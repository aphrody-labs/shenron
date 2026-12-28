import { container, injectable } from "tsyringe";
import { ChannelType, PermissionFlagsBits } from "discord.js";
import { NotBot } from "@aphrody/shenron-discord-kit";
import { Bot, Discord, Guard, On, type ArgsOf } from "discordx";
import { hybridSearch } from "~/lib/rag";
import { generateLlmAnswer } from "~/lib/llm";
import { logger } from "~/lib/logger";
import { generateVoiceSanctuaryReply, getActiveVoiceSanctuary } from "~/lib/voice-sanctuary";
import { SettingsService } from "~/services/SettingsService";
import { VoiceAgentService } from "~/services/VoiceAgentService";

const PROACTIVE_PERSONAS = new Set(["grandpretre"]);

const LORE_KEYWORDS = [
  "goku",
  "vegeta",
  "freezer",
  "cell",
  "buu",
  "gohan",
  "trunks",
  "piccolo",
  "whis",
  "beerus",
  "bulma",
  "krillin",
  "broly",
  "bardock",
  "kamehameha",
  "fusion",
  "daima",
  "saiyan",
  "namek",
];

const ASK_MORE: Record<string, string> = {
  whis: "Oh oh, posez une question plus précise sur nos archives, je vous prie.",
  beerus: "Parle plus clairement, ou je détruis ta planète !",
  shenron: "Exprime ton souhait plus clairement, mortel.",
  grandpretre: "Formulez votre requête avec plus de précision, créature.",
  kaio: "Hé hé, sois plus précis, jeune combattant !",
  enma: "Précise ta demande. Suivant !",
};

class BaseAutonomousChat {
  constructor(protected personaId: "whis" | "beerus" | "shenron" | "grandpretre" | "kaio") {}

  private async isNoChatChannel(message: ArgsOf<"messageCreate">[0]): Promise<boolean> {
    const type = message.channel.type;
    if (type === ChannelType.GuildAnnouncement || type === ChannelType.AnnouncementThread) {
      return true;
    }
    const settings = container.resolve(SettingsService);
    const announceId = await settings.getSnowflake("channel.announce");
    if (announceId && message.channelId === announceId) return true;
    const raw = await settings.getString("chat.blacklist_channels", "");
    if (
      raw &&
      raw
        .split(/[\s,]+/)
        .filter(Boolean)
        .includes(message.channelId)
    )
      return true;
    return false;
  }

  async handleMessage(message: ArgsOf<"messageCreate">[0]) {
    if (!message.inGuild()) return;

    const settings = container.resolve(SettingsService);
    if (!(await settings.getBool("chat.autonomous_enabled", false))) return;

    const botUser = message.client.user;
    if (!botUser) return;

    if (await this.isNoChatChannel(message)) return;

    const content = (message.content || "").toLowerCase();
    const isMentioned = message.mentions.has(botUser.id);
    const isNameCalled = content.length > 0 && content.includes(this.personaId);
    let shouldRespond = isMentioned || isNameCalled;

    if (!shouldRespond && PROACTIVE_PERSONAS.has(this.personaId)) {
      const isQuestion =
        content.includes("?") ||
        /^(comment|pourquoi|qui|quel|quelle|où|est-ce|combien)/i.test(content);
      const containsDbzTerms = LORE_KEYWORDS.some((k) => content.includes(k));
      if (isQuestion && containsDbzTerms && Math.random() < 0.03) {
        shouldRespond = true;
      }
    }

    if (!shouldRespond) return;

    const query = (message.content || "")
      .replace(new RegExp(`<@!?${botUser.id}>`, "g"), "")
      .replace(new RegExp(this.personaId, "gi"), "")
      .trim();

    if (query.length < 3) {
      await message.reply(ASK_MORE[this.personaId] ?? ASK_MORE.whis).catch(() => {});
      return;
    }

    try {
      await message.channel.sendTyping().catch(() => {});
      const answer = await this.generateAnswer(query, message.channelId);
      await message
        .reply({ content: answer, allowedMentions: { parse: [], repliedUser: true } })
        .catch(() => {});
    } catch (err) {
      logger.error(err as Error, `[AUTONOMOUS CHAT] Generation failed for ${this.personaId}`);
    }
  }

  protected async generateAnswer(query: string, channelId: string): Promise<string> {
    const { results } = await hybridSearch(query, 5);
    return generateLlmAnswer(query, results, this.personaId, {
      sessionId: `discord:${channelId}`,
    });
  }
}

@Discord()
@Bot("shenron")
@injectable()
export class GrandPretreAutonomousChat extends BaseAutonomousChat {
  constructor() {
    super("grandpretre");
  }

  @On({ event: "messageCreate" })
  @Guard(NotBot)
  async onMessage([message]: ArgsOf<"messageCreate">) {
    if (message.inGuild() && getActiveVoiceSanctuary(message.channelId)) return;
    await this.handleMessage(message);
  }
}

@Discord()
@Bot("shenron")
@injectable()
export class WhisAutonomousChat extends BaseAutonomousChat {
  constructor() {
    super("whis");
  }

  @On({ event: "messageCreate" })
  @Guard(NotBot)
  async onMessage([message]: ArgsOf<"messageCreate">) {
    if (message.inGuild() && getActiveVoiceSanctuary(message.channelId)) return;
    await this.handleMessage(message);
  }
}

@Discord()
@Bot("shenron")
@injectable()
export class BeerusAutonomousChat extends BaseAutonomousChat {
  constructor() {
    super("beerus");
  }

  @On({ event: "messageCreate" })
  @Guard(NotBot)
  async onMessage([message]: ArgsOf<"messageCreate">) {
    if (message.inGuild() && getActiveVoiceSanctuary(message.channelId)) return;
    await this.handleMessage(message);
  }
}

@Discord()
@Bot("shenron")
@injectable()
export class ShenronAutonomousChat extends BaseAutonomousChat {
  constructor() {
    super("shenron");
  }

  @On({ event: "messageCreate" })
  @Guard(NotBot)
  async onMessage([message]: ArgsOf<"messageCreate">) {
    if (message.inGuild()) {
      const sanctuary = getActiveVoiceSanctuary(message.channelId);
      if (sanctuary) {
        if (!message.member?.permissions?.has(PermissionFlagsBits.Administrator)) {
          return;
        }
        const text = (message.content || "").trim();
        if (text.length >= 2 && !text.startsWith("/")) {
          sanctuary.lastActiveAt = Date.now();
          try {
            await message.channel.sendTyping().catch(() => {});
            const { answer } = await generateVoiceSanctuaryReply({
              channelId: message.channelId,
              speakerName: message.member?.displayName ?? message.author.username,
              text,
              persona: sanctuary.persona,
            });
            if (container.isRegistered(VoiceAgentService)) {
              void container
                .resolve(VoiceAgentService)
                .speak(message.guildId, answer)
                .catch(() => {});
            }
            await message
              .reply({ content: answer, allowedMentions: { parse: [], repliedUser: true } })
              .catch(() => {});
          } catch (err) {
            logger.error(err as Error, "[VOICE SANCTUARY] Generation failed");
          }
          return;
        }
      }
    }
    await this.handleMessage(message);
  }
}
