#!/usr/bin/env bun
// SPDX-License-Identifier: Apache-2.0
/**
 * Provision Cloudflare DNS + Zero Trust Access for `admin.dragonballfr.com`:
 *   1. Proxied CNAME `admin.dragonballfr.com` -> `shenron` Cloudflare Tunnel
 *   2. Access Application `shenron-admin`
 *   3. Policies:
 *      - Bypass for verified owner, Omar, and fleet static IPs
 *      - Non-Identity (Service Auth) for headless MCP, CLI, and fleet agent service tokens
 *      - Allow for human OAuth (Google/Cloudflare + optional GitHub `aphrody-labs` org IdP)
 *
 * Usage:
 *   bun deploy/cloudflare/cli/setup-admin-access.ts           # dry-run
 *   bun deploy/cloudflare/cli/setup-admin-access.ts --apply   # apply live via Cloudflare API
 */

export interface AdminAccessConfig {
  accountId: string;
  zoneId: string;
  tunnelId: string;
  domain: string;
  appName: string;
  allowIps: string[];
  serviceTokenIds: string[];
  allowEmails: string[];
  allowEmailDomains: string[];
  githubOrg: string;
}

export const DEFAULT_ADMIN_ACCESS_CONFIG: AdminAccessConfig = {
  accountId: "ca22c1a51a145f919b54afa18d936516",
  zoneId: "255ff360c8d411f03086741b50539641",
  tunnelId: "f2ddf195-5d19-4321-8b12-259c7c57659b",
  domain: "admin.dragonballfr.com",
  appName: "shenron-admin",
  allowIps: [
    "81.64.138.142/32",
    "92.170.252.46/32",
    "51.255.162.6/32",
    "2001:41d0:305:2100::a461/128",
  ],
  serviceTokenIds: [
    "46e9903e-5708-4f59-a8b2-73c7fa66c3d4", // aphrody-mcp-gateway
    "27d8125e-392e-4ba9-9a11-dcfcd905fceb", // aphrody-agents
    "4922660c-c01d-40fc-9e16-108daf72f11d", // fleet-agents-fr2
  ],
  allowEmails: ["contact@aphrody.com"],
  allowEmailDomains: ["aphrody.com"],
  githubOrg: "aphrody-labs",
};

export interface AccessPolicySpec {
  name: string;
  decision: "bypass" | "non_identity" | "allow";
  precedence: number;
  include: Record<string, unknown>[];
}

export function buildAdminPolicies(
  cfg: AdminAccessConfig,
  githubIdpId?: string,
): AccessPolicySpec[] {
  const humanInclude: Record<string, unknown>[] = [
    ...cfg.allowEmails.map((email) => ({ email: { email } })),
    ...cfg.allowEmailDomains.map((domain) => ({ email_domain: { domain } })),
  ];
  if (githubIdpId) {
    humanInclude.push({
      github_organization: {
        name: cfg.githubOrg,
        identity_provider_id: githubIdpId,
      },
    });
  }
  return [
    {
      name: "Allow owner, Omar and fleet IPs",
      decision: "bypass",
      precedence: 1,
      include: cfg.allowIps.map((ip) => ({ ip: { ip } })),
    },
    {
      name: "Allow headless MCP, CLI and fleet agents",
      decision: "non_identity",
      precedence: 2,
      include: cfg.serviceTokenIds.map((token_id) => ({ service_token: { token_id } })),
    },
    {
      name: "Allow Aphrody Labs OAuth owners",
      decision: "allow",
      precedence: 3,
      include: humanInclude,
    },
  ];
}

async function cfRequest<T>(
  token: string,
  method: string,
  path: string,
  body?: unknown,
): Promise<T> {
  const res = await fetch(`https://api.cloudflare.com/client/v4${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const json = (await res.json()) as {
    success?: boolean;
    result?: T;
    errors?: Array<{ code: number; message: string }>;
  };
  if (!res.ok || !json.success) {
    const detail = json.errors?.map((e) => `${e.code}: ${e.message}`).join("; ") || res.statusText;
    throw new Error(`Cloudflare API ${method} ${path} failed (${res.status}): ${detail}`);
  }
  return json.result as T;
}

async function main(): Promise<void> {
  const apply = Bun.argv.includes("--apply");
  const cfg = DEFAULT_ADMIN_ACCESS_CONFIG;
  const token = process.env.CLOUDFLARE_API_TOKEN?.trim() ?? "";

  if (!apply) {
    const policies = buildAdminPolicies(cfg);
    console.log(
      JSON.stringify(
        {
          mode: "dry-run",
          dns: {
            type: "CNAME",
            name: cfg.domain,
            content: `${cfg.tunnelId}.cfargotunnel.com`,
            proxied: true,
          },
          accessApp: { name: cfg.appName, domain: cfg.domain, type: "self_hosted" },
          policies,
        },
        null,
        2,
      ),
    );
    return;
  }

  if (!token) throw new Error("CLOUDFLARE_API_TOKEN is required for --apply");

  // 1. Ensure proxied CNAME for admin.dragonballfr.com
  const existingDns = await cfRequest<Array<{ id: string; type: string; content: string }>>(
    token,
    "GET",
    `/zones/${cfg.zoneId}/dns_records?name=${encodeURIComponent(cfg.domain)}`,
  );
  const tunnelTarget = `${cfg.tunnelId}.cfargotunnel.com`;
  let dnsAction = "unchanged";
  if (existingDns.length === 0) {
    await cfRequest(token, "POST", `/zones/${cfg.zoneId}/dns_records`, {
      type: "CNAME",
      name: cfg.domain,
      content: tunnelTarget,
      proxied: true,
      ttl: 1,
    });
    dnsAction = "created";
  } else if (existingDns[0]?.content !== tunnelTarget) {
    await cfRequest(token, "PATCH", `/zones/${cfg.zoneId}/dns_records/${existingDns[0]?.id}`, {
      type: "CNAME",
      name: cfg.domain,
      content: tunnelTarget,
      proxied: true,
      ttl: 1,
    });
    dnsAction = "updated";
  }

  // 2. Discover configured Identity Providers (including GitHub if present)
  const idps = await cfRequest<Array<{ id: string; type: string; name: string }>>(
    token,
    "GET",
    `/accounts/${cfg.accountId}/access/identity_providers`,
  );
  const githubIdp = idps.find((i) => i.type === "github");

  // 3. Ensure Access Application for admin.dragonballfr.com
  const existingApps = await cfRequest<Array<{ id: string; domain: string; name: string }>>(
    token,
    "GET",
    `/accounts/${cfg.accountId}/access/apps`,
  );
  const foundApp = existingApps.find((a) => a.domain === cfg.domain);
  const appBody = {
    name: cfg.appName,
    domain: cfg.domain,
    type: "self_hosted",
    session_duration: "24h",
    auto_redirect_to_identity: false,
    allowed_idps: idps.map((i) => i.id),
    http_only_cookie_attribute: true,
    same_site_cookie_attribute: "lax",
  };
  let appId: string;
  let appAction: string;
  if (foundApp) {
    await cfRequest(token, "PUT", `/accounts/${cfg.accountId}/access/apps/${foundApp.id}`, appBody);
    appId = foundApp.id;
    appAction = "updated";
  } else {
    const created = await cfRequest<{ id: string }>(
      token,
      "POST",
      `/accounts/${cfg.accountId}/access/apps`,
      appBody,
    );
    appId = created.id;
    appAction = "created";
  }

  // 4. Sync the 3 Access Policies idempotently by name
  const existingPolicies = await cfRequest<Array<{ id: string; name: string; reusable?: boolean }>>(
    token,
    "GET",
    `/accounts/${cfg.accountId}/access/apps/${appId}/policies`,
  );
  const desiredPolicies = buildAdminPolicies(cfg, githubIdp?.id);
  const policyResults: Array<{ name: string; action: string; id: string }> = [];
  for (const spec of desiredPolicies) {
    const existing = existingPolicies.find((p) => p.name === spec.name);
    if (existing) {
      await cfRequest(
        token,
        "PUT",
        // Reusable policies are updated at the account level; the app endpoint refuses them.
        existing.reusable
          ? `/accounts/${cfg.accountId}/access/policies/${existing.id}`
          : `/accounts/${cfg.accountId}/access/apps/${appId}/policies/${existing.id}`,
        spec,
      );
      policyResults.push({ name: spec.name, action: "updated", id: existing.id });
    } else {
      const created = await cfRequest<{ id: string }>(
        token,
        "POST",
        `/accounts/${cfg.accountId}/access/apps/${appId}/policies`,
        spec,
      );
      policyResults.push({ name: spec.name, action: "created", id: created.id });
    }
  }

  console.log(
    JSON.stringify(
      {
        ok: true,
        domain: cfg.domain,
        dnsAction,
        appAction,
        appId,
        githubIdpConfigured: Boolean(githubIdp),
        policies: policyResults,
      },
      null,
      2,
    ),
  );
}

if (import.meta.main) {
  await main();
}
