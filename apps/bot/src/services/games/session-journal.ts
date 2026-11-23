/**
 * In-memory journal for active mini-game sessions (zero SQLite, zero local DB).
 */
export interface JournalEntry {
  id: string;
  game: string;
  players: string[];
  stake: number;
  channelId?: string;
  messageId?: string;
  startedAt: number;
  bootId: string;
}

export const HEARTBEAT_MS = 30_000;
export const STALE_AFTER_MS = 3 * HEARTBEAT_MS;

export function journalPathFor(_unused: string | undefined): string | null {
  return null;
}

const sharedBoots = new Map<string, number>();
const sharedSessions = new Map<string, JournalEntry>();

export class GameSessionJournal {
  readonly bootId = crypto.randomUUID();
  private readonly boots: Map<string, number>;
  private readonly sessions: Map<string, JournalEntry>;

  constructor(private readonly namespace: string | null = null) {
    if (namespace) {
      this.boots = sharedBoots;
      this.sessions = sharedSessions;
    } else {
      this.boots = new Map();
      this.sessions = new Map();
    }
  }

  private key(id: string, bootId = this.bootId): string {
    return `${this.namespace ?? "local"}:${bootId}:${id}`;
  }

  heartbeat(now = Date.now()): void {
    if (!this.namespace) return;
    this.boots.set(this.bootId, now);
  }

  open(entry: Omit<JournalEntry, "bootId" | "startedAt">, now = Date.now()): void {
    if (!this.namespace) return;
    this.boots.set(this.bootId, now);
    this.sessions.set(this.key(entry.id), {
      ...entry,
      stake: Math.max(0, Math.trunc(entry.stake)),
      bootId: this.bootId,
      startedAt: now,
    });
  }

  update(id: string, patch: Partial<Pick<JournalEntry, "channelId" | "messageId">>): void {
    const k = this.key(id);
    const existing = this.sessions.get(k);
    if (!existing) return;
    this.sessions.set(k, {
      ...existing,
      channelId: patch.channelId ?? existing.channelId,
      messageId: patch.messageId ?? existing.messageId,
    });
  }

  close(id: string): void {
    this.sessions.delete(this.key(id));
  }

  takeOrphans(now = Date.now()): JournalEntry[] {
    const cutoff = now - STALE_AFTER_MS;
    const orphans: JournalEntry[] = [];
    for (const [k, entry] of this.sessions) {
      if (entry.bootId === this.bootId) continue;
      const hb = this.boots.get(entry.bootId) ?? 0;
      if (hb < cutoff) {
        orphans.push(entry);
        this.sessions.delete(k);
      }
    }
    return orphans;
  }

  entries(): JournalEntry[] {
    return [...this.sessions.values()];
  }
}
