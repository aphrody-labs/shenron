// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import { hookOutput } from "./guard.ts";

describe("PreToolUse guard", () => {
  test("Claude Code: allow prints nothing, deny uses hookSpecificOutput", () => {
    expect(hookOutput({ tool_input: { command: "ls" } })).toBe("");
    const deny = JSON.parse(hookOutput({ tool_input: { command: "git add -A" } }));
    expect(deny.decision).toBeUndefined();
    expect(deny.hookSpecificOutput.hookEventName).toBe("PreToolUse");
    expect(deny.hookSpecificOutput.permissionDecision).toBe("deny");
    expect(deny.hookSpecificOutput.permissionDecisionReason).toContain("git add -A");
  });

  test("Antigravity: decision object", () => {
    expect(JSON.parse(hookOutput({ toolCall: { args: { CommandLine: "ls" } } }))).toEqual({
      decision: "allow",
    });
    expect(
      JSON.parse(hookOutput({ toolCall: { args: { CommandLine: "docker compose up" } } })).decision,
    ).toBe("deny");
  });
});
