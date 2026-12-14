// SPDX-License-Identifier: Apache-2.0
import * as fs from "node:fs";

const BLOCKED_RULES: ReadonlyArray<{ pattern: RegExp; reason: string }> = [
  {
    pattern: /\brm\s+-[a-z]*r[a-z]*f[a-z]*\s+\/srv\/shenron\b/i,
    reason: "Blocked destructive production directory deletion (/srv/shenron).",
  },
  {
    pattern: /\bdocker\s+(?:rm|rmi|system\s+prune|compose|buildx?)\b/i,
    reason: "Docker is retired on Shenron (ADR 0009/0010): use native Rust systemd units.",
  },
  {
    pattern: /\bgit\s+(?:add\s+(?:-A|--all)|reset\s+--hard|stash\b)/i,
    reason: "Blocked shared-index hazard (AGENTS.md forbids git add -A, reset --hard, and stash).",
  },
  {
    pattern: /\bsystemctl\s+(?:restart|stop|disable|mask)\s+[^\n]*rose[-_]?griffon/i,
    reason: "Blocked cross-product action: Shenron tooling must never touch rosegriffon services.",
  },
];

export function evaluateGuard(cmd: string): { decision: "allow" | "deny"; reason?: string } {
  for (const rule of BLOCKED_RULES) {
    if (rule.pattern.test(cmd)) {
      return { decision: "deny", reason: rule.reason };
    }
  }
  return { decision: "allow" };
}

if (import.meta.main) {
  try {
    const input = fs.readFileSync(0, "utf-8");
    const data = JSON.parse(input) as { toolCall?: { args?: { CommandLine?: string } } };
    const cmd = data.toolCall?.args?.CommandLine ?? "";
    console.log(JSON.stringify(evaluateGuard(cmd)));
  } catch {
    console.log(JSON.stringify({ decision: "allow" }));
  }
}
