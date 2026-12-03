// SPDX-License-Identifier: Apache-2.0
package main

import (
	"context"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"testing"
	"time"
)

func TestValidateRepoManifest(t *testing.T) {
	root, err := filepath.Abs(filepath.Join("..", "..", "..", ".."))
	if err != nil {
		t.Fatalf("resolve repo root: %v", err)
	}
	m, err := loadManifest(root)
	if err != nil {
		t.Fatalf("load manifest: %v", err)
	}
	report := validateManifest(root, m)
	if !report.OK {
		t.Fatalf("manifest validation failed: %v", report.Problems)
	}
	if report.Units < 3 {
		t.Fatalf("expected at least 3 systemd units checked, got %d", report.Units)
	}
}

func TestProbeEndpointsConcurrent(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte(`{"ok":true}`))
	}))
	defer srv.Close()

	results := probeEndpoints(context.Background(), map[string]ServiceConfig{
		"backend": {Unit: "shenron.service", Health: srv.URL + "/api/v1/health"},
		"bot":     {Unit: "shenron-bot.service", Health: srv.URL + "/api/internal/bot/health"},
	}, 2*time.Second)

	if len(results) != 2 {
		t.Fatalf("expected 2 results, got %d", len(results))
	}
	for _, r := range results {
		if !r.OK || r.StatusCode != http.StatusOK {
			t.Fatalf("expected OK probe for %s, got %+v", r.Service, r)
		}
	}
}
