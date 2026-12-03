/* oxlint-disable jsx-a11y/control-has-associated-label -- legacy UI kept as-is (behavior-preserving lint pass) */
"use client";

import { LoadingText } from "@/components/LoadingText";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Send, Trash2, Webhook as WebhookIcon, Copy, Check } from "lucide-react";
import { type FormEvent, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { api } from "@/lib/admin-api";
import { PlainField } from "@/components/editor/PlainField";

const URL_PLACEHOLDER = "https://…";

interface Channel {
  id: string;
  name: string;
  type: number;
  parentId: string | null;
}

interface Webhook {
  id: string;
  name: string | null;
  channel_id: string | null;
  avatar: string | null;
  token?: string;
  url?: string;
  user?: { id: string; username: string; avatar: string | null };
}

export default function WebhooksPage() {
  const t = useTranslations("admin.webhooks");
  const qc = useQueryClient();
  const [filterChannel, setFilterChannel] = useState<string>("");

  const channels = useQuery({
    queryKey: ["discord", "channels"],
    queryFn: () => api.get<{ channels: Channel[] }>("/discord/channels"),
  });

  const webhooks = useQuery({
    queryKey: ["webhooks", filterChannel],
    queryFn: () =>
      api.get<{ webhooks: Webhook[] }>(
        filterChannel ? `/webhooks?channel_id=${filterChannel}` : "/webhooks",
      ),
  });

  const create = useMutation({
    mutationFn: (data: { channel_id: string; name: string }) =>
      api.post<{ webhook: Webhook }>("/webhooks/create", data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["webhooks"] }),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/webhooks/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["webhooks"] }),
  });

  const textChannels = useMemo(
    () => (channels.data?.channels ?? []).filter((c) => c.type === 0 || c.type === 5),
    [channels.data],
  );

  const [createForm, setCreateForm] = useState({ channel_id: "", name: "" });
  const [executing, setExecuting] = useState<Webhook | null>(null);

  function handleDelete(w: Webhook) {
    if (!confirm(t("deleteConfirm", { name: w.name ?? t("unnamed") }))) return;
    remove.mutate(w.id);
  }

  return (
    <div className="space-y-4">
      <div className="dbz-panel p-4">
        <div className="flex items-center gap-2 mb-2">
          <WebhookIcon className="h-5 w-5 text-dbz-orange" />
          <h2 className="text-lg font-saiyan text-dbz-orange uppercase">{t("title")}</h2>
        </div>
        <p className="text-sm text-zinc-300">{t("intro")}</p>
        <p className="mt-1 text-xs text-dbz-blue-light">{t("tagline")}</p>
      </div>

      <div className="dbz-panel p-3 flex flex-wrap items-end gap-3">
        <div className="min-w-[200px] flex-1">
          <label htmlFor="page-filtrer-par-salon" className="mb-1 block text-xs text-zinc-400">
            {t("filterByChannel")}
          </label>
          <select
            id="page-filtrer-par-salon"
            className="w-full bg-dbz-bg border border-dbz-border rounded px-2 py-1.5 text-sm text-zinc-200 focus:border-dbz-orange outline-none"
            value={filterChannel}
            onChange={(e) => setFilterChannel(e.target.value)}
          >
            <option value="">{t("allChannels")}</option>
            {textChannels.map((c) => (
              <option key={c.id} value={c.id}>
                #{c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          if (!createForm.channel_id || !createForm.name) return;
          create.mutate(createForm);
          setCreateForm({ channel_id: "", name: "" });
        }}
        className="dbz-panel p-4 grid gap-3 sm:grid-cols-3"
      >
        <div>
          <label htmlFor="page-salon-cible" className="mb-1 block text-xs text-zinc-400">
            {t("targetChannel")}
          </label>
          <select
            id="page-salon-cible"
            className="w-full bg-dbz-bg border border-dbz-border rounded px-2 py-1.5 text-sm text-zinc-200 focus:border-dbz-orange outline-none"
            value={createForm.channel_id}
            onChange={(e) => setCreateForm({ ...createForm, channel_id: e.target.value })}
            required
          >
            <option value="">{t("chooseChannel")}</option>
            {textChannels.map((c) => (
              <option key={c.id} value={c.id}>
                #{c.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="page-nom-du-webhook" className="mb-1 block text-xs text-zinc-400">
            {t("name")}
          </label>
          <input
            id="page-nom-du-webhook"
            className="w-full bg-dbz-bg border border-dbz-border rounded px-2 py-1.5 text-sm text-zinc-200 focus:border-dbz-orange outline-none"
            value={createForm.name}
            onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
            placeholder={t("namePlaceholder")}
            maxLength={80}
            required
          />
        </div>
        <button
          type="submit"
          disabled={create.isPending || !createForm.channel_id || !createForm.name}
          className="dbz-button self-end disabled:opacity-40"
        >
          <Plus className="h-3 w-3 inline-block mr-1" />
          {create.isPending ? t("creating") : t("create")}
        </button>
      </form>

      <div className="dbz-panel overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead className="border-b border-dbz-border bg-dbz-bg text-xs uppercase tracking-wide text-dbz-blue-light">
            <tr>
              <th className="px-3 py-2 text-left">{t("colName")}</th>
              <th className="px-3 py-2 text-left">{t("colChannel")}</th>
              <th className="px-3 py-2 text-left">{t("colId")}</th>
              <th className="px-3 py-2 text-left">{t("colUrl")}</th>
              <th className="px-3 py-2 text-right">{t("colActions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-dbz-border">
            {webhooks.isLoading && (
              <tr>
                <td colSpan={5} className="p-6 text-center text-zinc-500 text-sm">
                  <LoadingText />
                </td>
              </tr>
            )}
            {webhooks.data?.webhooks.map((w) => {
              const chan = textChannels.find((c) => c.id === w.channel_id);
              return (
                <tr key={w.id} className="hover:bg-dbz-blue-light/5">
                  <td className="px-3 py-2 text-zinc-100">{w.name ?? t("unnamed")}</td>
                  <td className="px-3 py-2 text-zinc-400">
                    {chan ? `#${chan.name}` : w.channel_id}
                  </td>
                  <td className="px-3 py-2 font-mono text-xs text-zinc-500">{w.id}</td>
                  <td className="px-3 py-2">
                    <CopyUrl url={w.url ?? ""} />
                  </td>
                  <td className="px-3 py-2 text-right">
                    <div className="flex justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => setExecuting(w)}
                        disabled={!w.url}
                        className="text-xs px-2 py-1 border border-dbz-border text-zinc-300 hover:text-dbz-orange hover:border-dbz-orange/50 rounded transition-colors disabled:opacity-30"
                        title={t("sendTitle")}
                      >
                        <Send className="h-3 w-3 inline-block" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(w)}
                        disabled={remove.isPending}
                        className="text-xs px-2 py-1 border border-red-900/50 text-red-400 hover:bg-red-900/20 rounded transition-colors disabled:opacity-40"
                        title={t("deleteTitle")}
                      >
                        <Trash2 className="h-3 w-3 inline-block" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {webhooks.data?.webhooks.length === 0 && (
              <tr>
                <td colSpan={5} className="p-6 text-center text-sm text-zinc-500">
                  {t("empty")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {executing && executing.url && (
        <ExecuteModal webhook={executing} onClose={() => setExecuting(null)} />
      )}
    </div>
  );
}

function CopyUrl({ url }: { url: string }) {
  const t = useTranslations("admin.webhooks");
  const [copied, setCopied] = useState(false);
  if (!url) return <span className="text-xs text-zinc-600">—</span>;
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className="flex items-center gap-1 text-xs text-zinc-400 hover:text-dbz-orange transition-colors"
      title={t("copyUrl")}
    >
      {copied ? <Check className="h-3 w-3 text-green-400" /> : <Copy className="h-3 w-3" />}
      <span className="font-mono">{copied ? t("copied") : `${url.slice(0, 40)}…`}</span>
    </button>
  );
}

function ExecuteModal({ webhook, onClose }: { webhook: Webhook; onClose: () => void }) {
  const t = useTranslations("admin.webhooks");
  const tc = useTranslations("common");
  const [content, setContent] = useState("");
  const [username, setUsername] = useState(webhook.name ?? "");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [embedTitle, setEmbedTitle] = useState("");
  const [embedDesc, setEmbedDesc] = useState("");
  const [embedColor, setEmbedColor] = useState("#eab308");
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  const send = useMutation({
    mutationFn: async () => {
      const payload: Record<string, unknown> = {
        url: webhook.url,
        wait: true,
      };
      if (content) payload.content = content;
      if (username) payload.username = username;
      if (avatarUrl) payload.avatar_url = avatarUrl;
      if (embedTitle || embedDesc) {
        payload.embeds = [
          {
            title: embedTitle || undefined,
            description: embedDesc || undefined,
            color: parseInt(embedColor.replace("#", ""), 16),
            timestamp: new Date().toISOString(),
          },
        ];
      }
      return api.post("/webhooks/execute", payload);
    },
    onSuccess: () => setResult({ ok: true, text: t("sent") }),
    onError: (err) =>
      setResult({
        ok: false,
        text: t("error", { message: err instanceof Error ? err.message : String(err) }),
      }),
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="dbz-panel max-h-[85vh] w-full max-w-2xl overflow-y-auto">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-saiyan text-dbz-orange uppercase">
            {t("sendVia", { name: webhook.name ?? "" })}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-zinc-500 hover:text-zinc-200 text-xl leading-none"
            title={tc("close")}
          >
            ✕
          </button>
        </div>

        <p className="text-xs text-zinc-400 mb-4">{t("modalIntro")}</p>

        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="page-nom-d-affichage-optionnel"
                className="mb-1 block text-xs text-zinc-400"
              >
                {t("displayName")}
              </label>
              <input
                id="page-nom-d-affichage-optionnel"
                className="w-full bg-dbz-bg border border-dbz-border rounded px-2 py-1.5 text-sm text-zinc-200 focus:border-dbz-orange outline-none"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                maxLength={80}
                placeholder={t("displayNamePlaceholder")}
              />
            </div>
            <div>
              <label
                htmlFor="page-url-de-l-avatar-optionnel"
                className="mb-1 block text-xs text-zinc-400"
              >
                {t("avatarUrl")}
              </label>
              <input
                id="page-url-de-l-avatar-optionnel"
                className="w-full bg-dbz-bg border border-dbz-border rounded px-2 py-1.5 text-sm text-zinc-200 focus:border-dbz-orange outline-none"
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
                placeholder={URL_PLACEHOLDER}
              />
            </div>
          </div>

          <div>
            <span className="mb-1 block text-xs text-zinc-400">{t("content")}</span>
            <PlainField
              value={content}
              onChange={setContent}
              minRows={3}
              maxRows={18}
              maxLength={2000}
              placeholder={t("contentPlaceholder")}
            />
          </div>

          <fieldset className="space-y-2 rounded-lg border border-dbz-border p-3">
            <legend className="px-2 text-xs uppercase tracking-wide text-zinc-500">
              {t("embed")}
            </legend>
            <input
              className="w-full bg-dbz-bg border border-dbz-border rounded px-2 py-1.5 text-sm text-zinc-200 focus:border-dbz-orange outline-none"
              value={embedTitle}
              onChange={(e) => setEmbedTitle(e.target.value)}
              placeholder={t("embedTitle")}
              maxLength={256}
            />
            <PlainField
              value={embedDesc}
              onChange={setEmbedDesc}
              minRows={2}
              maxRows={16}
              maxLength={4096}
              placeholder={t("embedContent")}
            />
            <div className="flex items-center gap-2">
              <label htmlFor="page-couleur-de-la-barre" className="text-xs text-zinc-400">
                {t("barColor")}
              </label>
              <input
                id="page-couleur-de-la-barre"
                type="color"
                value={embedColor}
                onChange={(e) => setEmbedColor(e.target.value)}
                className="h-8 w-16 rounded border border-dbz-border bg-dbz-bg cursor-pointer"
              />
              <span className="font-mono text-xs text-zinc-500">{embedColor}</span>
            </div>
          </fieldset>

          {result && (
            <div
              className={`rounded p-2 text-xs ${
                result.ok
                  ? "bg-green-900/20 text-green-300 border border-green-800"
                  : "bg-red-900/20 text-red-300 border border-red-800"
              }`}
            >
              {result.text}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="text-xs px-3 py-1.5 border border-dbz-border text-zinc-400 hover:text-zinc-200 rounded transition-colors"
            >
              {tc("cancel")}
            </button>
            <button
              type="button"
              onClick={() => send.mutate()}
              disabled={send.isPending || (!content && !embedTitle && !embedDesc)}
              className="dbz-button !text-xs disabled:opacity-40"
            >
              <Send className="h-3 w-3 inline-block mr-1" />
              {send.isPending ? t("sending") : t("send")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
