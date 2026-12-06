import { singleton, inject } from "tsyringe";
import {
  ChannelType,
  OverwriteType,
  PermissionFlagsBits,
  type Guild,
  type GuildMember,
  type OverwriteResolvable,
  type VoiceChannel,
} from "discord.js";
import { BackendClient } from "~/lib/backend-client";

export interface VocalTempoRecord {
  channelId: string;
  ownerId: string;
  createdAt: number;
}

@singleton()
export class VocalTempoService {
  constructor(@inject(BackendClient) private backend: BackendClient) {}

  async createFor(
    guild: Guild,
    owner: GuildMember,
    hubParentId: string | undefined,
  ): Promise<VoiceChannel> {
    const parent = hubParentId ? await guild.channels.fetch(hubParentId).catch(() => null) : null;
    const category = parent?.type === ChannelType.GuildCategory ? parent : null;
    const bannedIds = await this.listBans(owner.id);

    // Inherit parent category overwrites so jail/muted/staff rules are preserved when adding
    // owner, bot, and persistent vocal-ban overwrites.
    const overwrites = new Map<string, OverwriteResolvable>();
    if (category?.permissionOverwrites?.cache) {
      for (const ow of category.permissionOverwrites.cache.values()) {
        overwrites.set(ow.id, {
          id: ow.id,
          type: ow.type,
          allow: ow.allow.bitfield,
          deny: ow.deny.bitfield,
        });
      }
    }

    const botId = guild.members?.me?.id ?? guild.client?.user?.id;
    if (botId) {
      overwrites.set(botId, {
        id: botId,
        type: OverwriteType.Member,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.Connect,
          PermissionFlagsBits.ManageChannels,
          PermissionFlagsBits.MoveMembers,
        ],
      });
    }

    overwrites.set(owner.id, {
      id: owner.id,
      type: OverwriteType.Member,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.ManageChannels,
        PermissionFlagsBits.MoveMembers,
        PermissionFlagsBits.MuteMembers,
        PermissionFlagsBits.DeafenMembers,
        PermissionFlagsBits.Connect,
        PermissionFlagsBits.Speak,
      ],
    });

    for (const bannedId of bannedIds) {
      if (!bannedId || bannedId === owner.id || bannedId === botId) continue;
      overwrites.set(bannedId, {
        id: bannedId,
        type: OverwriteType.Member,
        deny: [PermissionFlagsBits.Connect],
      });
    }

    const rawName = (owner.displayName || owner.user?.username || "vocal").trim() || "vocal";
    const name = `🔊 ${rawName}`.slice(0, 100);

    const channel = (await guild.channels.create({
      name,
      type: ChannelType.GuildVoice,
      parent: category ? category.id : null,
      permissionOverwrites: [...overwrites.values()],
    })) as VoiceChannel;

    try {
      await this.backend.rpc("vocalTempo.create", { channelId: channel.id, ownerId: owner.id });
    } catch (err) {
      await channel.delete("vocal tempo row insert failed").catch(() => {});
      throw err;
    }
    return channel;
  }

  async isTempo(channelId: string): Promise<boolean> {
    return (await this.ownerOf(channelId)) !== null;
  }

  async ownerOf(channelId: string): Promise<string | null> {
    return this.backend.rpcOr<string | null>("vocalTempo.ownerOf", { channelId }, null);
  }

  async listAll(): Promise<VocalTempoRecord[]> {
    return this.backend.rpcOr<VocalTempoRecord[]>("vocalTempo.list", {}, []);
  }

  async remove(channelId: string) {
    await this.backend.rpc("vocalTempo.remove", { channelId }).catch(() => null);
  }

  async banUser(ownerId: string, targetId: string) {
    await this.backend.rpc("vocalTempo.ban", { ownerId, targetId });
  }

  async unbanUser(ownerId: string, targetId: string) {
    await this.backend.rpc("vocalTempo.unban", { ownerId, targetId });
  }

  async listBans(ownerId: string): Promise<string[]> {
    return this.backend.rpcOr<string[]>("vocalTempo.listBans", { ownerId }, []);
  }
}
