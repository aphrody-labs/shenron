// SPDX-License-Identifier: Apache-2.0
import "./setup"; // must be first
import { describe, expect, mock, test } from "bun:test";
import { MessageFlags } from "discord.js";
import { MetadataStorage } from "discordx";
import { container } from "tsyringe";

await import("../src/_entries");
await MetadataStorage.instance.build();

const { LevelGameCommands, activeGravity, activeTowers } =
  await import("../src/commands/games/LevelGames");
const { BudokaiCommands, activeDuels, activeTournaments, TOURNAMENT_BET_AMOUNT } =
  await import("../src/commands/games/Budokai");
const { ArenaCommand, activeArenaBlitz } = await import("../src/commands/games/Arena");
const { ContextMenuCommands } = await import("../src/commands/utility/ContextMenus");
const { AdminCommands } = await import("../src/commands/admin/Admin");

function makeFakeInteraction(overrides: Record<string, unknown> = {}) {
  const events: string[] = [];
  let deferred = false;
  let replied = false;
  const replies: unknown[] = [];
  const edits: unknown[] = [];
  const followUps: unknown[] = [];

  const interaction: Record<string, unknown> = {
    guildId: "guild-1",
    channelId: "chan-1",
    locale: "fr",
    user: {
      id: "1001",
      username: "Omar",
      displayName: "Omar",
      bot: false,
      displayAvatarURL: () => "https://cdn.dragonballfr.com/avatar.png",
    },
    member: null,
    get deferred() {
      return deferred;
    },
    get replied() {
      return replied;
    },
    inCachedGuild: () => false,
    deferReply: mock(async () => {
      events.push("deferReply");
      deferred = true;
    }),
    deferUpdate: mock(async () => {
      events.push("deferUpdate");
      deferred = true;
    }),
    reply: mock(async (payload: unknown) => {
      events.push("reply");
      replied = true;
      replies.push(payload);
    }),
    editReply: mock(async (payload: unknown) => {
      events.push("editReply");
      edits.push(payload);
    }),
    update: mock(async (payload: unknown) => {
      events.push("update");
      replied = true;
      edits.push(payload);
    }),
    followUp: mock(async (payload: unknown) => {
      events.push("followUp");
      followUps.push(payload);
    }),
    message: { editable: false, edit: mock(async () => {}) },
    client: { ws: { ping: 42 }, guilds: { cache: { size: 1 } } },
    ...overrides,
  };

  return { interaction: interaction as never, events, replies, edits, followUps };
}

describe("bot-wide command registration & DI invariants", () => {
  test("all top-level slash commands respect Discord 100-command cap and bind @Bot('shenron')", () => {
    const slashes = MetadataStorage.instance.applicationCommandSlashes;
    expect(slashes.length).toBeGreaterThan(50);
    expect(slashes.length).toBeLessThanOrEqual(100);

    const unbound = slashes
      .filter((c) => !c.botIds?.includes("shenron"))
      .map((c) => `${c.classRef.name}.${String(c.key)} (/${c.name})`);
    expect(unbound).toEqual([]);
  });

  test("context menus are registered within Discord limits (<=5 message, <=5 user)", () => {
    const msgMenus = MetadataStorage.instance.applicationCommandMessages;
    const usrMenus = MetadataStorage.instance.applicationCommandUsers;
    expect(msgMenus.length).toBeGreaterThanOrEqual(1);
    expect(msgMenus.length).toBeLessThanOrEqual(5);
    expect(usrMenus.length).toBeGreaterThanOrEqual(2);
    expect(usrMenus.length).toBeLessThanOrEqual(5);
  });

  test("no duplicate top-level EN or FR slash command names", () => {
    const slashes = MetadataStorage.instance.applicationCommandSlashes;
    const enSet = new Set<string>();
    const frSet = new Set<string>();
    for (const c of slashes) {
      expect(enSet.has(c.name)).toBe(false);
      enSet.add(c.name);
      const fr = (c.nameLocalizations as Record<string, string> | undefined)?.fr;
      if (fr) {
        expect(frSet.has(fr)).toBe(false);
        frSet.add(fr);
      }
    }
  });

  test("every @Discord command class resolves cleanly through tsyringe DI", () => {
    const classes = new Set([
      ...MetadataStorage.instance.applicationCommandSlashes.map((c) => c.classRef),
      ...MetadataStorage.instance.applicationCommandMessages.map((c) => c.classRef),
      ...MetadataStorage.instance.applicationCommandUsers.map((c) => c.classRef),
    ]);
    for (const cls of classes) {
      expect(() => container.resolve(cls as never)).not.toThrow();
    }
  });
});

describe("/gravite & /tour-karin (LevelGameCommands) reliability", () => {
  test("/gravite defers before settings lookup, works uncached, and handles cash-out + double-click", async () => {
    activeGravity.clear();
    const store = new Map<string, string>();
    const order: string[] = [];
    const settings = {
      getRaw: mock(async (k: string) => {
        order.push("settings.getRaw");
        return store.get(k);
      }),
      set: mock(async (k: string, v: string) => {
        store.set(k, v);
      }),
    };
    const levels = { getUser: mock(async () => ({ xp: 5000, zeni: 2000, race: "saiyan" })) };
    const eco = { addZeni: mock(async () => {}) };
    const gameRewards = { grantGameXp: mock(async () => ({ xp: 150 })) };
    const rewards = { getSenzuCount: mock(async () => 2), addSenzu: mock(async () => {}) };
    const fusion = { getActivePartner: mock(async () => null), getState: mock(async () => null) };

    const cmd = new LevelGameCommands(
      settings as never,
      levels as never,
      eco as never,
      gameRewards as never,
      rewards as never,
      fusion as never,
    );

    const startFx = makeFakeInteraction({
      deferReply: mock(async () => {
        order.push("deferReply");
      }),
    });
    await cmd.gravity("train", startFx.interaction);
    expect(order[0]).toBe("deferReply");
    expect(startFx.edits).toHaveLength(1);
    expect(activeGravity.size).toBe(1);

    const session = [...activeGravity.values()][0]!;
    // Advance gravity safely then cash out
    session.gravityG = 50;
    const cashFx = makeFakeInteraction({ customId: `grav:act:${session.id}:cash` });
    await cmd.onGravityAction(cashFx.interaction);
    expect(cashFx.events[0]).toBe("deferUpdate");
    expect(eco.addZeni).toHaveBeenCalledTimes(1);
    expect(cashFx.edits).toHaveLength(1);

    // Double-click after completion replies ephemerally instead of silently returning
    const staleFx = makeFakeInteraction({ customId: `grav:act:${session.id}:push20` });
    await cmd.onGravityAction(staleFx.interaction);
    expect(staleFx.replies).toHaveLength(1);
    expect(
      ((staleFx.replies[0] as { flags?: number }).flags ?? 0) & MessageFlags.Ephemeral,
    ).toBeTruthy();
  });

  test("/tour-karin starts uncached and rejects stale clicks cleanly", async () => {
    activeTowers.clear();
    const store = new Map<string, string>();
    const cmd = new LevelGameCommands(
      {
        getRaw: mock(async (k: string) => store.get(k)),
        set: mock(async (k: string, v: string) => {
          store.set(k, v);
        }),
      } as never,
      { getUser: mock(async () => ({ xp: 5000, zeni: 1000, race: "saiyan" })) } as never,
      { addZeni: mock(async () => {}) } as never,
      { grantGameXp: mock(async () => ({ xp: 100 })) } as never,
      { getSenzuCount: mock(async () => 1), addSenzu: mock(async () => {}) } as never,
      { getActivePartner: mock(async () => null), getState: mock(async () => null) } as never,
    );

    const fx = makeFakeInteraction();
    await cmd.tower("climb", 1, fx.interaction);
    expect(fx.events[0]).toBe("deferReply");
    expect(fx.edits).toHaveLength(1);
    expect(activeTowers.size).toBe(1);

    const battle = [...activeTowers.values()][0]!;
    battle.status = "won";
    const dup = makeFakeInteraction({ customId: `tower:act:${battle.id}:strike` });
    await cmd.onTowerAction(dup.interaction);
    expect(dup.replies).toHaveLength(1);
  });
});

describe("/budokai & /duel (BudokaiCommands) reliability", () => {
  function makeBudokai() {
    const eco = {
      removeZeni: mock(async () => true),
      removeZeniUpTo: mock(async () => 0),
      creditZeni: mock(async () => {}),
    };
    const cmd = new BudokaiCommands(
      { getUser: mock(async () => ({ xp: 1000, zeni: 5000, race: "saiyan" })) } as never,
      eco as never,
      { grantGameXp: mock(async () => ({ xp: 100 })) } as never,
      { getActivePartner: mock(async () => null), getState: mock(async () => null) } as never,
      { getSenzuCount: mock(async () => 1), addSenzu: mock(async () => {}) } as never,
      {
        getState: mock(async () => ({
          weekKey: "2026-W50",
          factions: {},
          championRace: null,
          championWeekKey: null,
        })),
        getDuelLeaderboard: mock(async () => []),
        recordDuelResult: mock(async () => ({ delta: 20, winnerElo: 1020 })),
        addRacePoints: mock(async () => {}),
      } as never,
      { recordWeeklyProgress: mock(async () => {}) } as never,
    );
    return { cmd, eco };
  }

  test("opens, prevents silent overwrite, fills AI, accepts bet, starts with deferUpdate before payout, and cancels with refund", async () => {
    activeTournaments.clear();
    const { cmd, eco } = makeBudokai();

    const openFx = makeFakeInteraction();
    await cmd.budokai("open4", openFx.interaction);
    const t = activeTournaments.get("guild-1")!;
    expect(t).toBeDefined();
    expect(t.maxSlots).toBe(4);
    expect(t.participants).toHaveLength(1);

    // Calling open8 while open does NOT destroy the tournament
    const openAgainFx = makeFakeInteraction();
    await cmd.budokai("open8", openAgainFx.interaction);
    expect(activeTournaments.get("guild-1")?.id).toBe(t.id);

    // Fill remaining 3 slots with DBZ AI fighters
    const fillFx = makeFakeInteraction({ customId: `tourn:fill:${t.id}` });
    await cmd.onTournamentAction(fillFx.interaction);
    expect(fillFx.events[0]).toBe("deferUpdate");
    expect(t.participants).toHaveLength(4);

    // Place a 250 Zeni bet
    const betFx = makeFakeInteraction({
      customId: `tourn:betpick:${t.id}`,
      values: [t.participants[0]!.id],
    });
    await cmd.onTournamentBetPick(betFx.interaction);
    expect(betFx.events[0]).toBe("deferReply");
    expect(eco.removeZeni).toHaveBeenCalledWith("1001", TOURNAMENT_BET_AMOUNT);
    expect(t.bets["1001"]?.amount).toBe(TOURNAMENT_BET_AMOUNT);

    // Cancel refunds the bet cleanly
    const cancelFx = makeFakeInteraction({ customId: `tourn:cancel:${t.id}` });
    await cmd.onTournamentAction(cancelFx.interaction);
    expect(cancelFx.events[0]).toBe("deferUpdate");
    expect(t.cancelled).toBe(true);
    expect(eco.creditZeni).toHaveBeenCalled();

    // Open a new tournament, fill AI, and run to completion
    const open2 = makeFakeInteraction();
    await cmd.budokai("open4", open2.interaction);
    const t2 = activeTournaments.get("guild-1")!;
    await cmd.onTournamentAction(
      makeFakeInteraction({ customId: `tourn:fill:${t2.id}` }).interaction,
    );
    const startOrder: string[] = [];
    const startFx = makeFakeInteraction({
      customId: `tourn:start:${t2.id}`,
      deferUpdate: mock(async () => {
        startOrder.push("deferUpdate");
      }),
    });
    await cmd.onTournamentAction(startFx.interaction);
    expect(startOrder[0]).toBe("deferUpdate");
    expect(t2.finished).toBe(true);
    expect(t2.champion).not.toBeNull();
    expect(t2.matches.length).toBeGreaterThanOrEqual(3);
    expect((startFx.edits[0] as { attachments?: unknown[] }).attachments).toEqual([]);
  });

  test("/duel vs AI resolves turns and passes attachments: [] to prevent attachment accumulation", async () => {
    activeDuels.clear();
    const { cmd } = makeBudokai();
    const duelFx = makeFakeInteraction();
    await cmd.duel(undefined, 0, "fight", duelFx.interaction);
    expect(activeDuels.size).toBe(1);
    const duel = [...activeDuels.values()][0]!;

    const moveFx = makeFakeInteraction({ customId: `bduel:${duel.id}:strike` });
    await cmd.onDuelMove(moveFx.interaction);
    expect(moveFx.events[0]).toBe("deferUpdate");
    expect((moveFx.edits[0] as { attachments?: unknown[] }).attachments).toEqual([]);
  });
});

describe("/arene Arena Blitz, Context Menus & /admin health", () => {
  test("Arena Blitz plays 5 rounds and grants Zeni + XP on completion", async () => {
    activeArenaBlitz.clear();
    const eco = { creditZeni: mock(async () => {}) };
    const gameRewards = { grantGameXp: mock(async () => ({ xp: 120 })) };
    const cmd = new ArenaCommand(
      { getBool: mock(async () => false) } as never,
      eco as never,
      gameRewards as never,
    );

    const startFx = makeFakeInteraction({ customId: "arena:quickplay" });
    await cmd.onQuickplay(startFx.interaction);
    expect(activeArenaBlitz.size).toBe(1);
    const sess = [...activeArenaBlitz.values()][0]!;

    for (let i = 0; i < sess.questions.length; i++) {
      const correctIdx = sess.questions[i]!.correctIndex;
      const ansFx = makeFakeInteraction({ customId: `arena:ans:${sess.id}:${correctIdx}` });
      await cmd.onBlitzAnswer(ansFx.interaction);
    }

    expect(sess.finished).toBe(true);
    expect(sess.score).toBe(sess.questions.length);
    expect(eco.creditZeni).toHaveBeenCalledTimes(1);
    expect(gameRewards.grantGameXp).toHaveBeenCalledTimes(1);
  });

  test("Context menus verify canon and display user profile cleanly", async () => {
    const ctxCmd = new ContextMenuCommands(
      {
        verifier: mock(async (q: string) => ({
          question: q,
          verdict: {
            tier: "canon_absolu",
            tierLabel: "Canon Absolu",
            color: "#f59e0b",
            score: 100,
            verdict: "Oui, établi dans le manga original.",
            explanation: "Tome 27, chapitre 317.",
            origin: "doctrine",
          },
          references: [{ source: "Manga Tome 27", text: "Ch. 317", textFr: "Transformation SSJ" }],
        })),
      } as never,
      {
        getUser: mock(async () => ({
          xp: 12000,
          zeni: 3500,
          race: "saiyan",
          messageCount: 42,
          totalVoiceMs: 3_600_000,
        })),
        rankOf: mock(async () => 3),
      } as never,
    );

    const msgFx = makeFakeInteraction({
      targetMessage: { content: "Goku SSJ sur Namek est-il canon ?" },
    });
    await ctxCmd.verifyMessageCanon(msgFx.interaction);
    expect(msgFx.events[0]).toBe("deferReply");
    expect(msgFx.edits).toHaveLength(1);

    const usrFx = makeFakeInteraction({
      targetUser: {
        id: "2002",
        username: "Gohan",
        displayName: "Gohan",
        bot: false,
        displayAvatarURL: () => "https://cdn.dragonballfr.com/avatar.png",
      },
    });
    await ctxCmd.viewUserProfile(usrFx.interaction);
    expect(usrFx.events[0]).toBe("deferReply");
    expect(usrFx.edits).toHaveLength(1);
  });

  test("/admin health reports live runtime, cron, API and session diagnostics", async () => {
    const admin = new AdminCommands(
      {
        health: mock(async () => ({ ok: true })),
        baseUrl: "https://api.dragonballfr.com",
      } as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      { list: mock(() => [{ name: "raid-cron", running: false, lastError: null }]) } as never,
      {
        inspectAll: mock(async () => []),
        autoBindGuildChannels: mock(async () => ({
          bound: [],
          alreadyConfigured: [],
          unmatched: [],
        })),
        send: mock(async () => true),
        makeEmbed: mock(() => ({ setDescription: () => ({ addFields: () => ({}) }) })),
      } as never,
      { getHistory: mock(async () => []) } as never,
    );
    const fx = makeFakeInteraction();
    await admin.health(fx.interaction);
    expect(fx.events[0]).toBe("deferReply");
    expect(fx.edits).toHaveLength(1);

    const logsFx = makeFakeInteraction();
    await admin.logsControl("status", logsFx.interaction);
    expect(logsFx.events[0]).toBe("deferReply");
    expect(logsFx.edits).toHaveLength(1);
  });
});
