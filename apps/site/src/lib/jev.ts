// SPDX-License-Identifier: Apache-2.0
import "server-only";
import { resolveEnvChatJevPort, type ChatJevPort } from "@aphrody/shenron-api/chat";
import { shenronWorkerPool } from "@aphrody/shenron-native/worker";

export function siteChatJev(env: NodeJS.ProcessEnv): ChatJevPort | null {
  return resolveEnvChatJevPort(env, (request, options) =>
    shenronWorkerPool().jevRerank(request, options),
  );
}
