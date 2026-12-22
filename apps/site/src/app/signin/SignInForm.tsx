/* oxlint-disable react/set-state-in-effect -- the browser callback URL is unavailable during server rendering */
"use client";

import Link from "next/link";
import { FormEvent, useEffect, useId, useRef, useState } from "react";
import { sanitizeInternalPath } from "@aphrody/shenron-config/favorites";
import { Cadenas, Oeil } from "@aphrody/shenron-ui/icones";
import { useT } from "@/components/T";
import { authClient } from "@/lib/auth-client";
import { SITE_URL } from "@/lib/config";
import { storePasswordResetEmail } from "@/lib/password-reset-prefill";
import { onTablistKeyDown } from "@/lib/tablist-keys";

const CANONICAL_HOST = new URL(SITE_URL).hostname.toLowerCase();

type Props = { googleEnabled: boolean; emailSendingEnabled: boolean };
type Feedback = { tone: "error" | "notice"; text: string; retryDiscord?: boolean } | null;

const OAUTH_ORIGINS: Record<string, string> = {
  discord: "https://discord.com",
  google: "https://accounts.google.com",
};

const OAUTH_ERROR_COPY: Record<string, string> = {
  access_denied:
    "L’autorisation Discord a été annulée. Cliquez ci-dessous pour réessayer ou utilisez votre adresse e-mail.",
  consent_required:
    "Discord demande une nouvelle validation d’autorisation. Cliquez ci-dessous pour relancer la connexion.",
  state_mismatch:
    "La session de connexion a expiré avant le retour de Discord. Relancez la connexion en un clic.",
  invalid_code: "Le code d’autorisation Discord n’est plus valide. Relancez la connexion.",
  account_not_linked:
    "Ce compte Discord est déjà associé à un autre profil ou son adresse e-mail diffère. Connectez-vous par e-mail puis liez Discord dans les paramètres.",
  unable_to_create_user:
    "Impossible de finaliser la création du compte avec Discord. Réessayez ou utilisez une adresse e-mail.",
  server_error:
    "Le serveur d’authentification a rencontré une erreur temporaire. Réessayez dans un instant.",
};

const FIELD =
  "min-h-12 w-full rounded-xl border border-dbz-border bg-dbz-bg px-4 text-base text-white placeholder:text-white/50 transition-colors focus:border-dbz-orange focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dbz-orange";
const SECONDARY_BTN =
  "inline-flex min-h-12 w-full items-center justify-center gap-2.5 rounded-xl border border-dbz-border bg-dbz-bg/80 px-4 text-[0.9375rem] font-medium text-white transition-colors hover:border-dbz-yellow/60 hover:bg-dbz-bg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dbz-orange disabled:cursor-not-allowed disabled:opacity-50";
const TEXT_LINK =
  "inline-flex min-h-11 items-center text-sm text-white/80 underline underline-offset-4 transition-colors hover:text-dbz-yellow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dbz-orange disabled:cursor-not-allowed disabled:opacity-50";

function DiscordMark() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className="shrink-0"
    >
      <path d="M20.317 4.37a19.79 19.79 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
    </svg>
  );
}

export default function SignInForm({ googleEnabled, emailSendingEnabled }: Props) {
  const t = useT();
  const id = useId();
  const feedbackRef = useRef<HTMLDivElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [callbackURL, setCallbackURL] = useState("/dashboard");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setCallbackURL(sanitizeInternalPath(params.get("callbackURL"), 300) ?? "/dashboard");
    const allErrors = params.getAll("error").filter(Boolean);
    const errCode = allErrors[allErrors.length - 1] ?? null;
    if (errCode) {
      setFeedback({
        tone: "error",
        text: OAUTH_ERROR_COPY[errCode] ?? t("auth.signin.oauthError"),
        retryDiscord: true,
      });
    } else if (params.has("verified")) {
      setFeedback({ tone: "notice", text: t("auth.signin.verified") });
    }
  }, [t]);

  useEffect(() => {
    if (feedback?.tone === "error") feedbackRef.current?.focus();
  }, [feedback]);

  const fail = (key: string) => setFeedback({ tone: "error", text: t(key) });

  async function social(provider: "discord" | "google") {
    const host = window.location.hostname.toLowerCase();
    if (
      host !== "localhost" &&
      host !== "127.0.0.1" &&
      host !== CANONICAL_HOST &&
      host.endsWith(`.${CANONICAL_HOST}`)
    ) {
      window.location.assign(`${SITE_URL}/signin?callbackURL=${encodeURIComponent(callbackURL)}`);
      return;
    }
    setLoading(true);
    setFeedback(null);
    try {
      const result = await authClient.signIn.social({
        provider,
        callbackURL,
        errorCallbackURL: "/signin",
      });
      const url = result.data?.url;
      if (result.error || !result.data?.redirect || !url) throw new Error("oauth");
      const target = new URL(url);
      if (target.origin !== OAUTH_ORIGINS[provider]) throw new Error("oauth");
      window.location.assign(target.toString());
    } catch {
      fail("auth.signin.oauthError");
      setLoading(false);
    }
  }

  async function signInPasskey() {
    setLoading(true);
    setFeedback(null);
    try {
      const result = await authClient.signIn.passkey();
      if (result.error) throw new Error("passkey");
      window.location.assign(callbackURL);
    } catch {
      fail("auth.signin.passkeyError");
    } finally {
      setLoading(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setFeedback(null);
    try {
      if (mode === "signin") window.sessionStorage.setItem("shenron-auth-callback", callbackURL);
      const result =
        mode === "signup"
          ? await authClient.signUp.email({
              name: name.trim(),
              email: email.trim(),
              password,
              callbackURL,
            })
          : await authClient.signIn.email({ email: email.trim(), password, callbackURL });
      if (result.error) throw new Error("email");
      if (mode === "signup") {
        setFeedback({ tone: "notice", text: t("auth.signin.verifyEmail") });
        setMode("signin");
        setPassword("");
        return;
      }
      if (result.data?.token) window.location.assign(callbackURL);
      else setFeedback({ tone: "notice", text: t("auth.signin.verifyEmail") });
    } catch {
      fail(mode === "signup" ? "auth.signin.signupError" : "auth.signin.emailError");
    } finally {
      setLoading(false);
    }
  }

  async function sendMagicLink() {
    if (!email.trim()) {
      fail("auth.signin.magicLinkNeedsEmail");
      emailRef.current?.focus();
      return;
    }
    setLoading(true);
    setFeedback(null);
    try {
      const result = await authClient.signIn.magicLink({ email: email.trim(), callbackURL });
      if (result.error) throw new Error("magic");
      setFeedback({ tone: "notice", text: t("auth.signin.magicLinkSent") });
    } catch {
      fail("auth.signin.emailError");
    } finally {
      setLoading(false);
    }
  }

  const signup = mode === "signup";
  const feedbackId = `${id}-feedback`;
  const describedBy = (hint?: string) =>
    [hint, feedback?.tone === "error" ? feedbackId : null].filter(Boolean).join(" ") || undefined;

  return (
    <section className="mx-auto w-full max-w-[29rem] py-4 sm:py-8">
      <div className="rounded-2xl border border-dbz-border bg-dbz-surface p-6 sm:p-8">
        <header>
          <h1 className="font-display text-[2rem] font-bold tracking-[-0.025em] leading-tight text-white text-balance">
            {signup ? t("auth.signin.signupTitle") : t("auth.signin.title")}
          </h1>
          <p className="mt-2.5 text-[0.9375rem] leading-relaxed text-white/75">
            {t("auth.signin.lead")}
          </p>
        </header>

        <div
          role="tablist"
          aria-label={t("auth.signin.modeLabel")}
          onKeyDown={onTablistKeyDown}
          className="mt-6 grid grid-cols-2 gap-1 rounded-xl border border-dbz-border bg-dbz-bg p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={!signup}
            disabled={loading}
            onClick={() => {
              setMode("signin");
              setFeedback(null);
            }}
            className={`min-h-10 rounded-lg px-3 text-sm font-semibold transition-colors ${
              !signup
                ? "bg-dbz-surface text-white border border-dbz-border"
                : "text-white/70 hover:text-white"
            }`}
          >
            {t("auth.signin.title")}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={signup}
            disabled={loading}
            onClick={() => {
              setMode("signup");
              setFeedback(null);
            }}
            className={`min-h-10 rounded-lg px-3 text-sm font-semibold transition-colors ${
              signup
                ? "bg-dbz-surface text-white border border-dbz-border"
                : "text-white/70 hover:text-white"
            }`}
          >
            {t("auth.signin.createAccount")}
          </button>
        </div>

        {feedback && (
          <div
            ref={feedbackRef}
            id={feedbackId}
            tabIndex={-1}
            role={feedback.tone === "error" ? "alert" : "status"}
            className={`mt-5 rounded-xl border px-4 py-3.5 text-sm leading-relaxed text-white ${
              feedback.tone === "error"
                ? "border-dbz-red/80 bg-dbz-red/15"
                : "border-dbz-yellow/60 bg-dbz-yellow/10"
            }`}
          >
            <p>{feedback.text}</p>
            {feedback.retryDiscord && (
              <button
                type="button"
                disabled={loading}
                onClick={() => void social("discord")}
                className="mt-2.5 inline-flex min-h-9 items-center rounded-lg border border-white/25 bg-white/10 px-3 text-xs font-semibold text-white transition-colors hover:bg-white/20"
              >
                {t("auth.signin.discord")}
              </button>
            )}
          </div>
        )}

        <div className="mt-6 grid gap-2.5">
          <button
            type="button"
            disabled={loading}
            aria-busy={loading}
            onClick={() => void social("discord")}
            className="toriyama-btn min-h-12 w-full justify-center gap-2.5 normal-case tracking-normal text-[0.9375rem] font-semibold"
          >
            <DiscordMark />
            {t("auth.signin.discord")}
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={() => void signInPasskey()}
            className={SECONDARY_BTN}
          >
            <Cadenas size={18} />
            {t("auth.signin.passkey")}
          </button>

          {googleEnabled && (
            <button
              type="button"
              disabled={loading}
              onClick={() => void social("google")}
              className={SECONDARY_BTN}
            >
              {t("auth.signin.google")}
            </button>
          )}
        </div>

        <div className="mt-7 flex items-center gap-3">
          <span className="h-px flex-1 bg-dbz-border" aria-hidden="true" />
          <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-white/65">
            {t("auth.signin.orEmail")}
          </h2>
          <span className="h-px flex-1 bg-dbz-border" aria-hidden="true" />
        </div>

        <form
          className="mt-5 grid gap-4"
          aria-busy={loading}
          onSubmit={(event) => void submit(event)}
        >
          {signup && (
            <div className="grid gap-1.5">
              <label htmlFor={`${id}-name`} className="text-sm font-medium text-white">
                {t("auth.signin.name")}
              </label>
              <input
                id={`${id}-name`}
                autoComplete="name"
                autoCapitalize="words"
                required
                minLength={2}
                maxLength={48}
                value={name}
                aria-describedby={describedBy(`${id}-name-hint`)}
                onChange={(event) => setName(event.target.value)}
                className={FIELD}
              />
              <p id={`${id}-name-hint`} className="text-[0.8125rem] text-white/65">
                {t("auth.signin.nameHint", { min: 2, max: 48 })}
              </p>
            </div>
          )}

          <div className="grid gap-1.5">
            <label htmlFor={`${id}-email`} className="text-sm font-medium text-white">
              {t("auth.signin.email")}
            </label>
            <input
              ref={emailRef}
              id={`${id}-email`}
              type="email"
              inputMode="email"
              autoComplete={signup ? "email" : "username webauthn"}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              required
              value={email}
              aria-describedby={describedBy()}
              onChange={(event) => setEmail(event.target.value)}
              className={FIELD}
            />
          </div>

          <div className="grid gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor={`${id}-password`} className="text-sm font-medium text-white">
                {t("auth.signin.password")}
              </label>
              {!signup && emailSendingEnabled && (
                <Link
                  href="/forgot-password"
                  onClick={() => storePasswordResetEmail(email)}
                  className="text-xs font-medium text-white/75 underline underline-offset-4 hover:text-dbz-yellow"
                >
                  {t("auth.signin.forgotPassword")}
                </Link>
              )}
            </div>
            <div className="relative">
              <input
                id={`${id}-password`}
                type={showPassword ? "text" : "password"}
                autoComplete={signup ? "new-password" : "current-password"}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                required
                minLength={signup ? 12 : 1}
                maxLength={256}
                value={password}
                aria-describedby={describedBy(signup ? `${id}-password-hint` : undefined)}
                onChange={(event) => setPassword(event.target.value)}
                className={`${FIELD} pr-14`}
              />
              <button
                type="button"
                aria-pressed={showPassword}
                aria-label={
                  showPassword ? t("auth.signin.hidePassword") : t("auth.signin.showPassword")
                }
                onClick={() => setShowPassword((value) => !value)}
                className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-r-xl text-white/75 transition-colors hover:text-dbz-yellow"
              >
                <Oeil size={20} />
              </button>
            </div>
            {signup && (
              <p id={`${id}-password-hint`} className="text-[0.8125rem] tabular-nums text-white/65">
                {t("auth.signin.passwordHint", { min: 12 })} ({password.length}/12)
              </p>
            )}
          </div>

          <button type="submit" disabled={loading} aria-busy={loading} className={SECONDARY_BTN}>
            {loading
              ? t("auth.signin.working")
              : signup
                ? t("auth.signin.createAccount")
                : t("auth.signin.emailSubmit")}
          </button>
        </form>

        {!signup && emailSendingEnabled && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => void sendMagicLink()}
              className={TEXT_LINK}
            >
              {t("auth.signin.magicLink")}
            </button>
          </div>
        )}

        <footer className="mt-7 border-t border-dbz-border pt-5 text-[0.8125rem] leading-relaxed text-white/65">
          <p>
            {t("auth.signin.termsLead")}{" "}
            <Link href="/license" className="underline underline-offset-4 hover:text-dbz-yellow">
              {t("auth.signin.terms")}
            </Link>
            .
          </p>
          <Link
            href="/"
            className="mt-2 inline-flex min-h-11 items-center underline underline-offset-4 hover:text-dbz-yellow"
          >
            {t("auth.signin.home")}
          </Link>
        </footer>
      </div>
    </section>
  );
}
