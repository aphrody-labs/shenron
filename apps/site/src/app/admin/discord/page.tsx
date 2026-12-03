/* oxlint-disable jsx-a11y/control-has-associated-label -- legacy UI kept as-is (behavior-preserving lint pass) */
import { getTranslations } from "next-intl/server";
import { botAdmin } from "@/lib/bot-admin";

export const dynamic = "force-dynamic";

type Channel = {
  id: string;
  name: string;
  type: number;
  parentId?: string;
  position?: number;
};
type Role = {
  id: string;
  name: string;
  color: number;
  hexColor?: string;
  position: number;
  managed: boolean;
  memberCount?: number;
};

/** Discord channel type → message key under `admin.discord.channelTypes`. */
const CHANNEL_TYPES: Record<number, string> = {
  0: "text",
  2: "voice",
  4: "category",
  5: "announcement",
  13: "stage",
  15: "forum",
};

export default async function AdminDiscordPage() {
  const t = await getTranslations("admin");
  const [channelsData, rolesData] = await Promise.all([
    botAdmin.discord.channels().catch(() => ({ channels: [] })),
    botAdmin.roles("shenron").catch(() => ({ roles: [] })),
  ]);
  const channels = channelsData.channels as Channel[];
  const roles = (rolesData.roles ?? []) as Role[];

  const groupedChannels = channels.reduce<Record<number, Channel[]>>((acc, c) => {
    (acc[c.type] ??= []).push(c);
    return acc;
  }, {});

  return (
    <div className="w-full max-w-6xl mx-auto space-y-10">
      <header>
        <h1 className="text-4xl font-saiyan text-dbz-orange mb-2">{t("discord.heading")}</h1>
        <p className="text-sm text-dbz-blue-light mb-1">{t("discord.intro")}</p>
        <p className="text-xs text-white/50 uppercase tracking-widest">
          {t("discord.counts", { channels: channels.length, roles: roles.length })}
        </p>
      </header>

      {channels.length === 0 && roles.length === 0 && (
        <div className="dbz-panel p-6 text-center text-white/50">
          <p className="text-lg font-saiyan text-dbz-orange mb-2">
            {t("discord.unavailableTitle")}
          </p>
          <p className="text-sm">{t("discord.unavailableHint")}</p>
        </div>
      )}

      <section>
        <h2 className="text-2xl font-saiyan text-dbz-yellow uppercase mb-1">
          {t("discord.channelsTitle")}
        </h2>
        <p className="text-xs text-white/50 mb-4">{t("discord.channelsHint")}</p>
        {channels.length === 0 ? (
          <div className="dbz-panel p-6 text-center text-white/50">{t("discord.noChannels")}</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {Object.entries(groupedChannels)
              .toSorted((a, b) => Number(a[0]) - Number(b[0]))
              .map(([type, list]) => {
                const kind = CHANNEL_TYPES[Number(type)] ?? "unknown";
                const meta = {
                  label: t(`discord.channelTypes.${kind}.label`, { type }),
                  description: t(`discord.channelTypes.${kind}.description`),
                };
                return (
                  <div key={type} className="dbz-panel p-4">
                    <h3 className="font-saiyan text-base text-dbz-blue-light mb-0.5 uppercase">
                      {meta.label}{" "}
                      <span className="text-white/50 font-mono text-xs normal-case">
                        ({list.length})
                      </span>
                    </h3>
                    <p className="text-[10px] text-white/50 mb-3">{meta.description}</p>
                    <ul className="space-y-1 text-xs">
                      {list
                        .toSorted((a, b) => (a.position ?? 0) - (b.position ?? 0))
                        .map((c) => (
                          <li key={c.id} className="flex justify-between items-center gap-2">
                            <span className="text-white font-medium truncate">#{c.name}</span>
                            <span
                              className="text-gray-600 font-mono text-[10px] shrink-0"
                              title={t("discordId", { id: c.id })}
                            >
                              {c.id}
                            </span>
                          </li>
                        ))}
                    </ul>
                  </div>
                );
              })}
          </div>
        )}
      </section>

      <section>
        <h2 className="text-2xl font-saiyan text-dbz-yellow uppercase mb-1">
          {t("discord.rolesTitle")}
        </h2>
        <p className="text-xs text-white/50 mb-4">{t("discord.rolesHint")}</p>
        {roles.length === 0 ? (
          <div className="dbz-panel p-6 text-center text-white/50">{t("discord.noRoles")}</div>
        ) : (
          <div className="dbz-panel overflow-x-auto">
            <table className="w-full min-w-[500px]">
              <thead className="bg-dbz-border/50 border-b-2 border-dbz-border">
                <tr>
                  <th className="p-2 text-left text-xs font-bold uppercase tracking-widest text-dbz-blue-light">
                    {t("discord.colPriority")}
                  </th>
                  <th className="p-2 text-left text-xs font-bold uppercase tracking-widest text-dbz-blue-light">
                    {t("discord.colRoleName")}
                  </th>
                  <th className="p-2 text-left text-xs font-bold uppercase tracking-widest text-dbz-blue-light">
                    {t("discord.colColor")}
                  </th>
                  <th className="p-2 text-left text-xs font-bold uppercase tracking-widest text-dbz-blue-light">
                    {t("discord.colId")}
                  </th>
                  <th className="p-2 text-left text-xs font-bold uppercase tracking-widest text-dbz-blue-light">
                    {t("discord.colInfo")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-dbz-border">
                {[...roles]
                  .toSorted((a, b) => b.position - a.position)
                  .map((r) => {
                    const hexColor =
                      r.hexColor ??
                      (r.color !== 0 ? `#${r.color.toString(16).padStart(6, "0")}` : null);
                    return (
                      <tr key={r.id} className="hover:bg-dbz-blue-light/5">
                        <td className="p-2 font-mono text-xs text-gray-500">{r.position}</td>
                        <td className="p-2">
                          <span
                            className="font-bold"
                            style={{
                              color: hexColor ?? undefined,
                            }}
                          >
                            {r.name}
                          </span>
                        </td>
                        <td className="p-2">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-4 h-4 border border-dbz-border rounded-sm shrink-0"
                              style={{
                                backgroundColor: hexColor ?? "transparent",
                              }}
                            />
                            <code className="text-[10px] font-mono text-gray-400">
                              {hexColor ?? "—"}
                            </code>
                          </div>
                        </td>
                        <td
                          className="p-2 font-mono text-[10px] text-gray-600"
                          title={t("discordId", { id: r.id })}
                        >
                          {r.id}
                        </td>
                        <td className="p-2 text-[10px]">
                          {r.managed ? (
                            <span className="text-dbz-orange">{t("discord.managed")}</span>
                          ) : (
                            <span className="text-white/20">{t("discord.manual")}</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
