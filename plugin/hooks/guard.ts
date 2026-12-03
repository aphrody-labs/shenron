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

type HookInput = {
  /** Claude Code PreToolUse payload. */
  tool_input?: { command?: string };
  /** Antigravity payload. */
  toolCall?: { args?: { CommandLine?: string } };
};

/**
 * Hook stdout for the calling harness, or "" for none.
 * Claude Code: nothing on allow, `hookSpecificOutput.permissionDecision: "deny"` on deny
 * (a top-level `decision: "allow"` fails its output validation).
 * Antigravity: `{ decision, reason }`.
 */
export function hookOutput(input: HookInput): string {
  if (input.tool_input !== undefined) {
    const verdict = evaluateGuard(input.tool_input.command ?? "");
    if (verdict.decision === "allow") return "";
    return JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: verdict.reason,
      },
    });
  }
  return JSON.stringify(evaluateGuard(input.toolCall?.args?.CommandLine ?? ""));
}

if (import.meta.main) {
  let input: HookInput | undefined;
  try {
    input = JSON.parse(fs.readFileSync(0, "utf-8")) as HookInput;
  } catch {
    // Unparseable payload: nothing to guard, and no output any harness could reject.
  }
  const out = input ? hookOutput(input) : "";
  if (out) console.log(out);
}
