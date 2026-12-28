// SPDX-License-Identifier: Apache-2.0
/** `ActivitySdk` over the real Embedded App SDK (172cebb7^:docs/products/bot-discord-refonte.md §3.3). */
import { DiscordSDK, Events } from "@discord/embedded-app-sdk";
import type { ActivitySdk } from "./sdk";

/** `identify` for the roster, `guilds.members.read` for the guild nickname. Nothing else. */
export const SCOPES = ["identify", "guilds.members.read"] as const;

export function createDiscordSdk(clientId: string, apiBase: string): ActivitySdk {
  const sdk = new DiscordSDK(clientId);
  return {
    kind: "discord",
    instanceId: sdk.instanceId,
    guildId: sdk.guildId,
    channelId: sdk.channelId ?? null,
    apiBase,
    async ready() {
      await sdk.ready();
      // Mobile clients may otherwise render the canvas-free UI without hardware acceleration.
      void sdk.commands.encourageHardwareAcceleration().catch(() => {});
    },
    async authorize() {
      const { code } = await sdk.commands.authorize({
        client_id: clientId,
        response_type: "code",
        state: "",
        prompt: "none",
        scope: [...SCOPES],
      });
      return code;
    },
    async authenticate(accessToken) {
      await sdk.commands.authenticate({ access_token: accessToken });
    },
    async locale() {
      try {
        return (await sdk.commands.userSettingsGetLocale()).locale;
      } catch {
        return null;
      }
    },
    async invite() {
      try {
        await sdk.commands.openInviteDialog();
      } catch {
        // Missing permission to invite: the button does nothing rather than showing an error.
      }
    },
    subscribeVoiceSpeaking(handler) {
      const channelId = sdk.channelId;
      if (!channelId) return () => {};
      const onStart = (payload: { user_id?: string }) => {
        if (payload?.user_id) handler({ userId: payload.user_id, speaking: true });
      };
      const onStop = (payload: { user_id?: string }) => {
        if (payload?.user_id) handler({ userId: payload.user_id, speaking: false });
      };
      const filter = { channel_id: channelId };
      void sdk.subscribe(Events.SPEAKING_START, onStart, filter).catch(() => {});
      void sdk.subscribe(Events.SPEAKING_STOP, onStop, filter).catch(() => {});
      return () => {
        void sdk.unsubscribe(Events.SPEAKING_START, onStart, filter).catch(() => {});
        void sdk.unsubscribe(Events.SPEAKING_STOP, onStop, filter).catch(() => {});
      };
    },
  };
}
