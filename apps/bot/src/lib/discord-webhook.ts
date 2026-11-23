/**
 * Helpers pour les Discord webhooks.
 * Webhook token (URL `https://discord.com/api/webhooks/{id}/{token}`) → execute.
 * Pas d'auth bot requise.
 */

const WEBHOOK_URL_RE =
  /^https?:\/\/(?:discord(?:app)?|ptb\.discord|canary\.discord)\.com\/api(?:\/v\d+)?\/webhooks\/(\d{17,20})\/([\w-]+)/;

export interface ParsedWebhook {
  id: string;
  token: string;
}

export function parseWebhookUrl(url: string): ParsedWebhook | null {
  const m = WEBHOOK_URL_RE.exec(url.trim());
  if (!m) return null;
  return { id: m[1]!, token: m[2]! };
}

function buildWebhookUrl(id: string, token: string): string {
  return `https://discord.com/api/v10/webhooks/${id}/${token}`;
}

interface EmbedField {
  name: string;
  value: string;
  inline?: boolean;
}

export interface Embed {
  title?: string;
  description?: string;
  url?: string;
  timestamp?: string;
  color?: number;
  footer?: { text: string; icon_url?: string };
  image?: { url: string };
  thumbnail?: { url: string };
  author?: { name: string; url?: string; icon_url?: string };
  fields?: EmbedField[];
}

export interface ExecuteWebhookPayload {
  content?: string;
  username?: string;
  avatar_url?: string;
  tts?: boolean;
  embeds?: Embed[];
  allowed_mentions?: {
    parse?: ("roles" | "users" | "everyone")[];
    roles?: string[];
    users?: string[];
    replied_user?: boolean;
  };
  flags?: number;
  thread_id?: string;
  thread_name?: string;
}

/**
 * Envoie un message via une webhook URL (id + token). Pas d'auth bot.
 * `wait=true` → renvoie le message créé ; sinon 204.
 */
export async function executeWebhook(
  url: string,
  payload: ExecuteWebhookPayload,
  opts: { wait?: boolean; threadId?: string } = {},
): Promise<{ id: string; channel_id: string } | null> {
  const parsed = parseWebhookUrl(url);
  if (!parsed) throw new Error("URL webhook invalide");
  const params = new URLSearchParams();
  if (opts.wait) params.set("wait", "true");
  if (opts.threadId) params.set("thread_id", opts.threadId);
  const target = `${buildWebhookUrl(parsed.id, parsed.token)}${params.toString() ? `?${params}` : ""}`;
  const res = await fetch(target, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`webhook execute ${res.status}: ${text || res.statusText}`);
  }
  if (res.status === 204) return null;
  return (await res.json()) as { id: string; channel_id: string };
}
