// SPDX-License-Identifier: Apache-2.0
// Concurrent infrastructure manifest validator and HTTP endpoint probe for Shenron.
package main

import (
	"context"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"
)

type EnvironmentManifest struct {
	Schema    int                       `json:"schema"`
	Primary   string                    `json:"primary"`
	Toolchain ToolchainConfig           `json:"toolchain"`
	Services  map[string]ServiceConfig  `json:"services"`
	Lanes     map[string]LaneConfig     `json:"lanes"`
}

type ToolchainConfig struct {
	BunChannel string `json:"bunChannel"`
	BunSource  string `json:"bunSource"`
	Bun        string `json:"bun,omitempty"`
}

type ServiceConfig struct {
	Unit        string `json:"unit"`
	Health      string `json:"health"`
	HealthHost  string `json:"healthHost,omitempty"`
	WaitSeconds int    `json:"waitSeconds"`
}

type LaneConfig struct {
	Toolchain string   `json:"toolchain"`
	Workspace string   `json:"workspace"`
	Inputs    []string `json:"inputs"`
	Services  []string `json:"services"`
}

type ProbeResult struct {
	Service    string `json:"service"`
	URL        string `json:"url"`
	StatusCode int    `json:"statusCode"`
	LatencyMs  int64  `json:"latencyMs"`
	OK         bool   `json:"ok"`
	Error      string `json:"error,omitempty"`
}

type CheckReport struct {
	OK        bool          `json:"ok"`
	Primary   string        `json:"primary"`
	Bun       string        `json:"bunChannel"`
	Units     int           `json:"unitsChecked"`
	Problems  []string      `json:"problems"`
	Probes    []ProbeResult `json:"probes,omitempty"`
}

func loadManifest(root string) (*EnvironmentManifest, error) {
	raw, err := os.ReadFile(filepath.Join(root, "infra", "environment.json"))
	if err != nil {
		return nil, fmt.Errorf("read infra/environment.json: %w", err)
	}
	var m EnvironmentManifest
	if err := json.Unmarshal(raw, &m); err != nil {
		return nil, fmt.Errorf("parse infra/environment.json: %w", err)
	}
	return &m, nil
}

func validateManifest(root string, m *EnvironmentManifest) CheckReport {
	report := CheckReport{
		Primary:  m.Primary,
		Bun:      m.Toolchain.BunChannel,
		Problems: []string{},
	}
	if m.Primary != "native" {
		report.Problems = append(report.Problems, fmt.Sprintf("primary must be native, got %q", m.Primary))
	}
	if m.Toolchain.BunChannel != "canary" {
		report.Problems = append(report.Problems, fmt.Sprintf("bunChannel must be canary, got %q", m.Toolchain.BunChannel))
	}
	if m.Toolchain.Bun != "" {
		report.Problems = append(report.Problems, "hardcoded Bun version pin is forbidden")
	}

	names := make([]string, 0, len(m.Services))
	for k := range m.Services {
		names = append(names, k)
	}
	sort.Strings(names)

	for _, name := range names {
		svc := m.Services[name]
		unitPath := filepath.Join(root, "infra", "systemd", svc.Unit)
		body, err := os.ReadFile(unitPath)
		if err != nil {
			report.Problems = append(report.Problems, fmt.Sprintf("missing systemd unit %s: %v", svc.Unit, err))
			continue
		}
		report.Units++
		if !strings.Contains(string(body), "ProtectSystem=strict") {
			report.Problems = append(report.Problems, fmt.Sprintf("unit %s missing ProtectSystem=strict", svc.Unit))
		}
	}

	report.OK = len(report.Problems) == 0
	return report
}

func probeEndpoints(ctx context.Context, services map[string]ServiceConfig, timeout time.Duration) []ProbeResult {
	client := &http.Client{Timeout: timeout}
	names := make([]string, 0, len(services))
	for k := range services {
		names = append(names, k)
	}
	sort.Strings(names)

	results := make([]ProbeResult, len(names))
	var wg sync.WaitGroup
	for i, name := range names {
		svc := services[name]
		wg.Add(1)
		go func(idx int, svcName string, cfg ServiceConfig) {
			defer wg.Done()
			start := time.Now()
			req, err := http.NewRequestWithContext(ctx, http.MethodGet, cfg.Health, nil)
			if err != nil {
				results[idx] = ProbeResult{Service: svcName, URL: cfg.Health, Error: err.Error()}
				return
			}
			if cfg.HealthHost != "" {
				req.Host = cfg.HealthHost
			}
			resp, err := client.Do(req)
			elapsed := time.Since(start).Milliseconds()
			if err != nil {
				results[idx] = ProbeResult{Service: svcName, URL: cfg.Health, LatencyMs: elapsed, Error: err.Error()}
				return
			}
			_ = resp.Body.Close()
			results[idx] = ProbeResult{
				Service:    svcName,
				URL:        cfg.Health,
				StatusCode: resp.StatusCode,
				LatencyMs:  elapsed,
				OK:         resp.StatusCode >= 200 && resp.StatusCode < 400,
			}
		}(i, name, svc)
	}
	wg.Wait()
	return results
}

func run(args []string) error {
	fs := flag.NewFlagSet("shenron-probe", flag.ContinueOnError)
	root := fs.String("root", ".", "repository root")
	live := fs.Bool("live", false, "probe live HTTP health endpoints")
	timeout := fs.Duration("timeout", 3*time.Second, "per-endpoint HTTP probe timeout")
	if err := fs.Parse(args); err != nil {
		return err
	}
	m, err := loadManifest(*root)
	if err != nil {
		return err
	}
	report := validateManifest(*root, m)
	if *live {
		report.Probes = probeEndpoints(context.Background(), m.Services, *timeout)
		for _, p := range report.Probes {
			if !p.OK {
				report.OK = false
			}
		}
	}
	enc := json.NewEncoder(os.Stdout)
	enc.SetIndent("", "  ")
	if err := enc.Encode(report); err != nil {
		return err
	}
	if !report.OK {
		return errors.New("shenron-probe check failed")
	}
	return nil
}

func main() {
	if err := run(os.Args[1:]); err != nil {
		fmt.Fprintf(os.Stderr, "error: %v\n", err)
		os.Exit(1)
	}
}
