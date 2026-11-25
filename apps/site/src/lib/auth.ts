import { betterAuth, type BetterAuthOptions } from "better-auth";
import { bearer } from "better-auth/plugins/bearer";
import { magicLink } from "better-auth/plugins/magic-link";
import { twoFactor } from "better-auth/plugins/two-factor";
import { nextCookies } from "better-auth/next-js";
import { passkey } from "@aphrody/shenron-auth/options";
import { APIError } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "./db";
import * as schema from "../db/schema";
import { baPasskey, baTwoFactor } from "@aphrody/shenron-db/schema";
import { env } from "./env";
import { and, eq } from "drizzle-orm";
import { purgeAccountData } from "./account-data";
import { invalidateCurrentUser } from "./current-user-cache";
import { AUTH_BASE_PATH, normalizeBaseUrl, resolveBetterAuthSecret } from "@aphrody/shenron-auth";
import {
  createMemoryRateLimitStorage,
  siteRateLimitStorage,
  type BetterAuthRateLimitStorage,
} from "./auth-rate-limit";
import {
  SESSION_COOKIE_CACHE,
  advancedOptions,
  discordProvider,
  drizzleDebugLogs,
  loggingOptions,
} from "@aphrody/shenron-auth/options";
import { siteAllowedHosts, siteTrustedOrigins } from "@aphrody/shenron-auth/origins";

/** Variables d'env lues par la configuration Better Auth du site. */
export interface SiteAuthEnv {
  NODE_ENV: "development" | "production" | "test";
  BETTER_AUTH_URL?: string;
  BETTER_AUTH_SECRET: string;
  DISCORD_CLIENT_ID: string;
  DISCORD_CLIENT_SECRET: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  RESEND_API_KEY?: string;
  AUTH_EMAIL_FROM?: string;
}

async function sendTransactionalEmail(
  authEnv: SiteAuthEnv,
  input: { to: string; subject: string; text: string },
): Promise<void> {
  const apiKey = authEnv.RESEND_API_KEY?.trim() || process.env.RESEND_API_KEY?.trim();
  const from = authEnv.AUTH_EMAIL_FROM?.trim() || process.env.AUTH_EMAIL_FROM?.trim();
  if (!apiKey || !from) {
    throw new APIError("SERVICE_UNAVAILABLE", {
      message: "L’envoi d’e-mails transactionnels n’est pas configuré.",
    });
  }
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [input.to], subject: input.subject, text: input.text }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    throw new APIError("BAD_GATEWAY", {
      message: `L’envoi d’e-mail a échoué (${response.status}).`,
    });
  }
}

/** Dépendances injectées dans {@link buildAuthOptions} (base, purge, cache). */
export interface SiteAuthDeps {
  env: SiteAuthEnv;
  db: typeof db;
  purgeAccountData: typeof purgeAccountData;
  invalidateCurrentUser: typeof invalidateCurrentUser;
  /** Stockage du rate limit ; défaut : compteur en mémoire (tests). */
  rateLimitStorage?: BetterAuthRateLimitStorage;
}

// Le hook `afterDelete` ne peut plus lire ba_account (supprimé en cascade par
// Better Auth). Le hook précédent mémorise donc uniquement l'identifiant
// métier non sensible, pour la durée de la même requête.
const PENDING_DELETION_TTL = 10 * 60_000;

function validateAvatarUrl(value: string | null | undefined): void {
  if (!value) return;
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new APIError("BAD_REQUEST", { message: "L’URL de l’avatar est invalide." });
  }
  if (parsed.protocol !== "https:") {
    throw new APIError("BAD_REQUEST", { message: "L’avatar doit utiliser une URL HTTPS." });
  }
}

/**
 * Configuration de l'adaptateur Drizzle. `debugLogs` suit `drizzleDebugLogs` :
 * l'adaptateur journalise les valeurs des clauses WHERE, dont le jeton de
 * session. Bavard en développement seulement.
 */
export function authDatabaseConfig(nodeEnv: string | undefined) {
  return {
    provider: "pg" as const,
    debugLogs: drizzleDebugLogs(nodeEnv),
    schema: {
      user: schema.baUser,
      session: schema.baSession,
      account: schema.baAccount,
      verification: schema.baVerification,
      passkey: baPasskey,
      twoFactor: baTwoFactor,
    },
  };
}

/**
 * Options Better Auth du site, sans effet de bord : les tests les construisent
 * avec des dépendances factices et vérifient crochets, journalisation et
 * fournisseur Discord sans ouvrir PostgreSQL.
 */
export function buildAuthOptions(deps: SiteAuthDeps) {
  const authEnv = deps.env;
  const production = authEnv.NODE_ENV === "production";
  // URL canonique du site. `normalizeBaseUrl` = `.trim()` + strip trailing slash :
  // défense contre une valeur d'env polluée (ex. BETTER_AUTH_URL posée via `echo`
  // qui ajoute un \n final → redirectURI malformé → Discord rejette le callback).
  const siteUrl = normalizeBaseUrl(authEnv.BETTER_AUTH_URL);
  const pendingDeletion = new Map<
    string,
    { appUserId: string; discordId: string; expiresAt: number }
  >();

  return {
    appName: "DBFR",
    // Dynamic baseURL avec allowlist → cookie domain = host courant.
    // S2 (172cebb7^:docs/architecture/STACK.md §2.2) : aucun hôte joker (un hôte de confiance
    // joker = redirection ouverte) ; localhost n'existe que hors production.
    // Doc: https://better-auth.com/docs/guides/dynamic-base-url
    baseURL: {
      allowedHosts: siteAllowedHosts({ production }),
      protocol: "https" as const,
      // Fallback = domaine canonique (cf. CLAUDE.md). Doit matcher l'URL du
      // site et le redirectURI Discord pour que le cookie de state OAuth soit
      // posé et relu sur le même host (sinon "invalid_state").
      fallback: siteUrl,
    },

    basePath: AUTH_BASE_PATH,
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 12,
      maxPasswordLength: 256,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: ({ user, url }) =>
        sendTransactionalEmail(authEnv, {
          to: user.email,
          subject: "Réinitialiser votre mot de passe Dragon Ball France",
          text: `Cliquez sur ce lien pour réinitialiser votre mot de passe :\n${url}`,
        }),
    },
    emailVerification: {
      sendOnSignIn: false,
      autoSignInAfterVerification: true,
      sendVerificationEmail: ({ user, url }) =>
        sendTransactionalEmail(authEnv, {
          to: user.email,
          subject: "Confirmez votre adresse e-mail Dragon Ball France",
          text: `Confirmez votre adresse e-mail avec ce lien :\n${url}`,
        }),
    },
    // Même résolution que le bot : >= 32 caractères, fail-closed en production.
    // En phase de build Next.js (prerendering/static analysis sans secrets de prod injectés),
    // repli sur secret éphémère pour permettre la collecte des routes.
    secret: resolveBetterAuthSecret({
      NODE_ENV:
        (process.env.NEXT_PHASE === "phase-production-build" ||
          process.env.npm_lifecycle_event === "build" ||
          process.env.SKIP_ENV_VALIDATION === "1") &&
        !authEnv.BETTER_AUTH_SECRET
          ? "development"
          : authEnv.NODE_ENV,
      BETTER_AUTH_SECRET: authEnv.BETTER_AUTH_SECRET,
    }).secret,
    // Limite de débit de /api/auth (règles spéciales par défaut de Better Auth,
    // plus strictes sur sign-in). Compteurs dans Redis, repli mémoire si Redis
    // tombe (lib/auth-rate-limit.ts). Pas de `secondaryStorage` global : il
    // déplacerait aussi les sessions dans Redis, et une panne Redis
    // déconnecterait tout le monde ; les sessions restent en PostgreSQL.
    rateLimit: {
      enabled: production,
      window: 60,
      max: 100,
      customStorage: deps.rateLimitStorage ?? createMemoryRateLimitStorage(),
      customRules: {
        "/sign-in/email": { window: 60, max: 5 },
        "/sign-up/email": { window: 60, max: 5 },
        "/sign-in/magic-link": { window: 60, max: 3 },
        "/request-password-reset": { window: 60, max: 3 },
        "/two-factor/*": { window: 60, max: 5 },
      },
    },
    // La suppression est immédiate pour une session fraîche. Les contenus qui
    // doivent rester publiés conservent leur auteur anonymisé ; les préférences
    // personnelles sont supprimées.
    user: {
      deleteUser: {
        enabled: true,
        beforeDelete: async (authUser: { id: string }) => {
          const now = Date.now();
          for (const [userId, entry] of pendingDeletion) {
            if (entry.expiresAt <= now) pendingDeletion.delete(userId);
          }
          const [linked] = await deps.db
            .select({ appUserId: schema.users.id, discordId: schema.users.discordId })
            .from(schema.baAccount)
            .innerJoin(schema.users, eq(schema.users.discordId, schema.baAccount.accountId))
            .where(
              and(
                eq(schema.baAccount.userId, authUser.id),
                eq(schema.baAccount.providerId, "discord"),
              ),
            )
            .limit(1);
          if (linked) {
            pendingDeletion.set(authUser.id, {
              ...linked,
              expiresAt: now + PENDING_DELETION_TTL,
            });
          }
        },
        afterDelete: async (authUser: { id: string }) => {
          const linked = pendingDeletion.get(authUser.id);
          pendingDeletion.delete(authUser.id);
          if (!linked || linked.expiresAt <= Date.now()) return;
          await deps.purgeAccountData({
            authUserId: authUser.id,
            appUserId: linked.appUserId,
            discordId: linked.discordId,
          });
        },
      },
    },
    databaseHooks: {
      user: {
        update: {
          before: async (
            user: Partial<{ name: string; image?: string | null }> & Record<string, unknown>,
          ) => {
            const name = typeof user.name === "string" ? user.name.trim() : user.name;
            if (typeof name === "string" && (name.length < 2 || name.length > 48)) {
              throw new APIError("BAD_REQUEST", {
                message: "Le pseudo doit contenir entre 2 et 48 caractères.",
              });
            }
            validateAvatarUrl(user.image);
            return { data: { ...user, name } };
          },
          after: async (user: { id: string }) => {
            // Le profil métier est résynchronisé au prochain rendu. Sans cette
            // invalidation, le dashboard pouvait garder l'ancien pseudo/avatar
            // pendant le TTL de 60 secondes après un enregistrement réussi.
            deps.invalidateCurrentUser(user.id);
          },
        },
      },
    },
    // Cache de session désactivé pour que suspension, rôle et révocation soient
    // appliqués dès la requête suivante.
    session: {
      cookieCache: { ...SESSION_COOKIE_CACHE },
      expiresIn: 60 * 60 * 24 * 30, // 30 jours durable
      updateAge: 60 * 60 * 24, // 24 heures
    },
    plugins: [
      bearer(),
      twoFactor({
        issuer: "Dragon Ball France",
        allowPasswordless: true,
        backupCodeOptions: { amount: 10, length: 10, storeBackupCodes: "encrypted" },
      }),
      passkey({
        rpID: new URL(siteUrl).hostname,
        rpName: "Dragon Ball France",
        origin: siteUrl,
      }),
      magicLink({
        expiresIn: 600,
        disableSignUp: true,
        sendMagicLink: ({ email, url }) =>
          sendTransactionalEmail(authEnv, {
            to: email,
            subject: "Votre lien de connexion à Dragon Ball France",
            text: `Ce lien de connexion expire dans 10 minutes et ne peut être utilisé qu’une fois :\n${url}`,
          }),
      }),
      nextCookies(),
    ],
    account: {
      encryptOAuthTokens: true,
      storeStateStrategy: "cookie" as const,
      accountLinking: {
        enabled: true,
        trustedProviders: ["discord", "google"],
      },
    },
    // Journal : en `debug`, Better Auth écrit le JETON DE SESSION EN CLAIR de
    // chaque visiteur connecté (constat du 2026-08-21, journal lisible par le
    // groupe `adm`). `loggingOptions` limite la production aux avertissements ;
    // `onAPIError` ci-dessous garde les traces qui servent vraiment.
    ...loggingOptions(authEnv.NODE_ENV),
    // Capture explicite des erreurs d'API + redirection propre vers /signin.
    onAPIError: {
      throw: false,
      errorURL: "/signin",
      onError: (error: unknown, ctx: unknown) => {
        const e = error as { message?: string; stack?: string; cause?: unknown };
        const path = (ctx as { path?: string } | undefined)?.path ?? "?";
        console.error(
          "[better-auth][API ERROR]",
          path,
          e?.message ?? String(error),
          e?.cause ? `cause=${JSON.stringify(e.cause)}` : "",
          e?.stack ?? "",
        );
      },
    },
    database: drizzleAdapter(deps.db, authDatabaseConfig(authEnv.NODE_ENV)),
    socialProviders: {
      // Preset partagé : `prompt: "consent"` (sans lui Better Auth émet
      // `prompt=none` → `consent_required` pour tout nouvel utilisateur),
      // portées supplémentaires dédoublonnées (Better Auth ajoute déjà
      // `identify email`), e-mail de substitution pour les comptes phone-only.
      // Pas de redirectURI en dur : il est calculé depuis le baseURL dynamique.
      discord: discordProvider({
        clientId: authEnv.DISCORD_CLIENT_ID,
        clientSecret: authEnv.DISCORD_CLIENT_SECRET,
        extraScopes: ["guilds", "guilds.members.read"],
      }),
      ...(authEnv.GOOGLE_CLIENT_ID && authEnv.GOOGLE_CLIENT_SECRET
        ? {
            google: {
              clientId: authEnv.GOOGLE_CLIENT_ID,
              clientSecret: authEnv.GOOGLE_CLIENT_SECRET,
              prompt: "select_account" as const,
            },
          }
        : {}),
    },
    // Login ouvert à tous les membres Discord — le site est public. L'élévation
    // admin (roleAdmin) est décidée dans lib/session.ts (politique staff du site) ;
    // le user métier y est upserté paresseusement au premier appel post-login.
    // S2 : origines de production seulement en production (localhost hors prod).
    trustedOrigins: siteTrustedOrigins({ production }),

    // `ipAddress` : nginx tourne sur le même hôte et pose X-Real-IP ; seul le
    // loopback est un proxy de confiance pour dérouler X-Forwarded-For.
    advanced: advancedOptions({ production }),
  } satisfies BetterAuthOptions;
}

export const auth = betterAuth(
  buildAuthOptions({
    env,
    db,
    purgeAccountData,
    invalidateCurrentUser,
    rateLimitStorage: siteRateLimitStorage(),
  }),
);
