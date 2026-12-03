// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import { buildAdminPolicies, DEFAULT_ADMIN_ACCESS_CONFIG } from "./setup-admin-access";

describe("setup-admin-access", () => {
  test("builds 3 ordered policies covering owner/Omar IPs, headless service tokens, and human OAuth", () => {
    const policies = buildAdminPolicies(DEFAULT_ADMIN_ACCESS_CONFIG, "gh-idp-1");
    expect(policies).toHaveLength(3);
    expect(policies[0]?.decision).toBe("bypass");
    expect(policies[0]?.include).toContainEqual({ ip: { ip: "81.64.138.142/32" } });
    expect(policies[0]?.include).toContainEqual({ ip: { ip: "92.170.252.46/32" } });
    expect(policies[1]?.decision).toBe("non_identity");
    for (const token_id of DEFAULT_ADMIN_ACCESS_CONFIG.serviceTokenIds) {
      expect(policies[1]?.include).toContainEqual({ service_token: { token_id } });
    }
    expect(policies[2]?.decision).toBe("allow");
    expect(policies[2]?.include).toContainEqual({
      github_organization: { name: "aphrody-labs", identity_provider_id: "gh-idp-1" },
    });
  });
});
