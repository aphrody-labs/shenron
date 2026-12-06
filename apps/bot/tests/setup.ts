/**
 * Test setup — pure Discord Gateway client environment (zero DB, zero SQLite).
 */
import "reflect-metadata";

// Hermetic tests must never touch the developer shell's ambient database or Redis.
delete process.env.DATABASE_URL;
delete process.env.REDIS_URL;
delete process.env.VALKEY_URL;

Bun.env.NODE_ENV = "test";
Bun.env.DISCORD_TOKEN ??= "test-token";
Bun.env.DISCORD_TOKEN_SHENRON ??= "test-token";
Bun.env.GUILD_ID ??= "1497167233280118896";
Bun.env.OWNER_ID ??= "11111111111111111";
Bun.env.JAIL_ROLE_ID ??= "1405635615827034194";
Bun.env.SHENRON_API_URL ??= "http://127.0.0.1:3000";
Bun.env.SHENRON_BOT_API_TOKEN ??= "test-bot-token";
Bun.env.LOG_LEVEL = "error";
