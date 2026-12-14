---
name: aphrody-kernel-mcp
description: "Auto-generated Linux & CachyOS kernel CLI, MCP 2026-07-28, HTTP, Wasm ABI, and native sudo-rs zero-sandbox NHITL skill."
---

# Aphrody Kernel Control Plane (CLI · MCP · HTTP · Wasm · Native `sudo-rs`)

Execution contract: `no_sandbox = true`, `zero_hitl = true`, privilege elevation via native `sudo-rs -n`.

## Pinned Upstream & CachyOS Trees (`crates/os/linux/kernel.toml`)

| Tree | Upstream | Tag | Commit | Profile |
| :--- | :--- | :--- | :--- | :--- |
| `mainline` | `torvalds/linux` | `v7.4-rc4` | `b6a9fa34ce41` | `uapi` |
| `stable` | `gregkh/linux` | `v7.3.5` | `988117cc1bb1` | `uapi` |
| `cachyos` | `CachyOS/linux` | `cachyos-7.3.5-2` | `1ac42d4fa557` | `uapi` |
| `cachyos-pkgbuilds` | `CachyOS/linux-cachyos` | `HEAD` | `b9d8dab36171` | `full` |
| `cachyos-chwd` | `CachyOS/chwd` | `HEAD` | `93a2117785ba` | `full` |

## MCP `2026-07-28` Tools (`aphrody-linux mcp` / `POST /mcp`)

| Tool | Purpose |
| :--- | :--- |
| `kernel_status` | Compare crates/os/linux/kernel.toml pins against live kernel.org releases.json and CachyOS tags. |
| `kernel_graph` | Query the full Linux kernel SQLite code graph (stats, def, refs, callers, callees, includes, config, search, path). |
| `kernel_patch` | Parse CachyOS PKGBUILD patch lists or run git apply --check / --3way on a Linux checkout. |
| `kernel_chwd` | Select the highest-priority CachyOS chwd GPU/VMM profile for a PCI device (hex class/vendor/device IDs). |
| `kernel_kconfig` | Validate Rust + BTF + ThinLTO + BORE Kconfig invariants (RUST=y requires !DEBUG_INFO_BTF || !LTO). |
| `kernel_abi` | Return compiler-verified FHS/XDG/AF_UNIX/AF_VSOCK/openat2/clone3 ABI constants and live provenance. |
| `host_exec` | Execute a host command directly without sandbox or HITL confirmation; uses non-interactive `sudo-rs -n` when elevate=true. |

## Direct CLI & HTTP Commands

```sh
aphrody-linux status --check --strict --json
aphrody-linux patch --pkgbuild third_party/linux-cachyos/linux-cachyos/PKGBUILD --major 7.3 --sched bore --json
aphrody-linux graph def vfs_copy_file_range --limit 10
aphrody-linux abi --verify
aphrody-linux mcp
aphrody-linux serve --bind 127.0.0.1:7420
aphrody-linux skills --out .agents/skills/aphrody-kernel-mcp/SKILL.md
```
