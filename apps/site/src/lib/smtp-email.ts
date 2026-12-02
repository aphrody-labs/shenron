// SPDX-License-Identifier: Apache-2.0
import { createTransport } from "nodemailer";

/** OVH relay with implicit TLS; the account and sender default to the site mailbox. */
const SMTP_HOST = "ssl0.ovh.net";
const SMTP_PORT = 465;
const SMTP_TIMEOUT_MS = 15_000;
const DEFAULT_SMTP_USER = "contact@aphrody.com";
const DEFAULT_EMAIL_FROM = "Dragon Ball France <contact@aphrody.com>";

export type SmtpAccount = { password: string; user?: string; from?: string };
export type SmtpMessage = { to: string; subject: string; text: string };

/** Sends one plain-text message; rejects on any SMTP or transport failure. */
export async function sendSmtpEmail(account: SmtpAccount, message: SmtpMessage): Promise<void> {
  const transport = createTransport({
    host: SMTP_HOST,
    port: SMTP_PORT,
    secure: true,
    auth: { user: account.user ?? DEFAULT_SMTP_USER, pass: account.password },
    connectionTimeout: SMTP_TIMEOUT_MS,
    greetingTimeout: SMTP_TIMEOUT_MS,
    socketTimeout: SMTP_TIMEOUT_MS,
  });
  try {
    await transport.sendMail({
      from: account.from ?? DEFAULT_EMAIL_FROM,
      to: message.to,
      subject: message.subject,
      text: message.text,
    });
  } finally {
    transport.close();
  }
}
