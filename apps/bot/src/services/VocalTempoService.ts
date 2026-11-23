import { singleton, inject } from "tsyringe";
import {
  ChannelType,
  PermissionFlagsBits,
  type Guild,
  type VoiceChannel,
  type GuildMember,
} from "discord.js";
import { BackendClient } from "~/lib/backend-client";

@singleton()
export class VocalTempoService {
  constructor(@inject(BackendClient) private backend: BackendClient) {}

  async createFor(
    guild: Guild,
    owner: GuildMember,
    hubParentId: string | undefined,
  ): Promise<VoiceChannel> {
    const parent = hubParentId ? await guild.channels.fetch(hubParentId).catch(() => null) : null;
    const channel = (await guild.channels.create({
      name: `🔊 ${owner.displayName}`,
      type: ChannelType.GuildVoice,
      parent: parent?.type === ChannelType.GuildCategory ? parent.id : null,
      permissionOverwrites: [
        {
          id: owner.id,
          allow: [
            PermissionFlagsBits.ManageChannels,
            PermissionFlagsBits.MoveMembers,
            PermissionFlagsBits.MuteMembers,
            PermissionFlagsBits.DeafenMembers,
            PermissionFlagsBits.Connect,
            PermissionFlagsBits.Speak,
          ],
        },
      ],
    })) as VoiceChannel;

    await this.backend.rpc("vocalTempo.create", { channelId: channel.id, ownerId: owner.id });
    return channel;
  }

  async isTempo(channelId: string): Promise<boolean> {
    return (await this.ownerOf(channelId)) !== null;
  }

  async ownerOf(channelId: string): Promise<string | null> {
    return this.backend.rpcOr<string | null>("vocalTempo.ownerOf", { channelId }, null);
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

  async isBanned(ownerId: string, targetId: string): Promise<boolean> {
    return this.backend.rpcOr<boolean>("vocalTempo.isBanned", { ownerId, targetId }, false);
  }
}
