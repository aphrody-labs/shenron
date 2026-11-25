import "reflect-metadata";
import { container } from "tsyringe";
import { Client, DIService } from "discordx";
import { tsyringeDependencyRegistryEngine } from "@discordx/di";

DIService.engine = tsyringeDependencyRegistryEngine.setInjector(container);

import { Events, Partials } from "discord.js";
import {
  createProductionCacheOptions,
  initApplicationCommandsSafe,
  registerGracefulShutdown,
  resolveGrantedIntents,
} from "@aphrody/shenron-discord-kit";
import { env } from "./lib/env";
import { admittedGuildIds } from "./lib/guild-admission";
import { logger } from "./lib/logger";
import { BackendClient } from "./lib/backend-client";
import { CronRegistry } from "./lib/cron-registry";
import { loadRaceLevelRoles } from "./lib/race-levels";
import { loadLevelThresholds } from "./lib/level-thresholds";
import { runBootAudit } from "./lib/boot-audit";
import { installComponentEmojiGuard } from "./lib/component-emoji";
import { installMemberFetchGuard } from "./lib/guild-members";
import { executeInteractionSafely } from "./lib/safe-interaction";
import { PERSONAS, PERSONA_IDS, type PersonaId } from "./lib/personas";

// Side-effect barrel — loads all @Discord decorated command and event classes
import "./_entries";
import { CommandPermissions } from "./guards/CommandPermissions";

const backend = container.resolve(BackendClient);

// Hydrate tier-role ladders and editable XP thresholds from the backend API
// (defaults stay active when the backend is unavailable at boot).
await loadRaceLevelRoles(backend)
  .then(() => logger.info("✓ race level roles loaded"))
  .catch((err) => logger.warn({ err }, "race level roles load skipped"));

await loadLevelThresholds(backend)
  .then(() => logger.info("✓ level thresholds loaded"))
  .catch((err) => logger.warn({ err }, "level thresholds load skipped"));

// Discord.js runtime guards installed before client creation.
installMemberFetchGuard();
installComponentEmojiGuard();

const desiredIntents = [...new Set(Object.values(PERSONAS).flatMap((p) => p.intents))];
const intents = PERSONAS.shenron.token
  ? await resolveGrantedIntents(PERSONAS.shenron.token, {
      desiredIntents,
      logger: {
        warn: (msg) => logger.warn(msg),
        error: (msg) => logger.error(msg),
      },
    })
  : desiredIntents;

const admittedGuilds = admittedGuildIds(env.GUILD_ID, env.ADDITIONAL_GUILD_IDS);

const client = new Client({
  botId: "shenron",
  intents,
  partials: [
    Partials.Channel,
    Partials.Message,
    Partials.GuildMember,
    Partials.User,
    Partials.Reaction,
  ],
  silent: env.NODE_ENV === "production",
  botGuilds: Array.from(admittedGuilds),
  guards: [CommandPermissions],
  ...createProductionCacheOptions(),
});
const clients = new Map<PersonaId, Client>(PERSONA_IDS.map((id) => [id, client]));

container.registerInstance(Client, client);
container.register("ClientMap", { useValue: clients });

client.once(Events.ClientReady, async () => {
  for (const [gid, guild] of client.guilds.cache) {
    if (admittedGuilds.has(gid)) continue;
    logger.warn(
      { persona: "shenron", gid, name: guild.name },
      "Unapproved guild detected; leaving",
    );
    await guild.leave().catch((err) => logger.error({ err, gid }, "guild.leave failed"));
  }

  await initApplicationCommandsSafe(client, {
    logger: {
      info: (msg) => logger.info(msg),
      error: (msg, ...args) => logger.error({ args }, msg),
    },
  });
  logger.info(
    { transport: backend.transportMode, apiUrl: backend.baseUrl },
    `✓ Shenron connected as ${client.user?.username} (full TypeScript Gateway client)`,
  );
  await runBootAudit(client).catch((err) => logger.error({ err }, "boot-audit failed"));
});

client.on(Events.GuildCreate, async (guild) => {
  if (admittedGuilds.has(guild.id)) {
    logger.info({ gid: guild.id, name: guild.name }, "Admitted guild joined; registering commands");
    await initApplicationCommandsSafe(client, {
      logger: {
        info: (msg) => logger.info(msg),
        error: (msg, ...args) => logger.error({ args }, msg),
      },
    });
    if (guild.id === env.GUILD_ID) {
      await runBootAudit(client).catch((err) => logger.error({ err }, "boot-audit failed"));
    }
    return;
  }
  logger.warn({ gid: guild.id, name: guild.name }, "Unapproved guild invitation; leaving");
  await guild.leave().catch((err) => logger.error({ err, gid: guild.id }, "guild.leave failed"));
});

client.on(Events.InteractionCreate, async (interaction) => {
  await executeInteractionSafely(client, interaction, { logger });
});

const DRAIN_TIMEOUT_MS = 10_000;
registerGracefulShutdown({
  timeoutMs: DRAIN_TIMEOUT_MS + 5_000,
  logger: {
    info: (msg) => logger.info(msg),
    warn: (msg, ...args) => logger.warn({ args }, msg),
    error: (msg, ...args) => logger.error({ args }, msg),
  },
  steps: [
    {
      name: "cron registry",
      action: async () => {
        const drain = await container.resolve(CronRegistry).drain(DRAIN_TIMEOUT_MS);
        if (!drain.drained) {
          logger.warn({ pending: drain.pending }, "Cron drain timed out during shutdown");
        }
      },
    },
    { name: "Discord Gateway", action: () => client.destroy() },
    { name: "PostgreSQL pool", action: () => backend.close() },
    {
      name: "native inference",
      action: async () =>
        (await import("@aphrody/shenron-pipeline/ai/native")).closeNativeShenronInference(),
    },
  ],
});

process.on("unhandledRejection", (reason) => {
  logger.error({ err: reason }, "Unhandled rejection");
});
process.on("uncaughtException", (err) => {
  logger.fatal({ err }, "Uncaught exception");
  process.exit(1);
});

try {
  await client.login(PERSONAS.shenron.token);
} catch (err) {
  logger.fatal({ err }, "Shenron failed to connect to Discord Gateway");
  process.exit(1);
}
