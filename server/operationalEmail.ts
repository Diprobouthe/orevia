import nodemailer from "nodemailer";
import { ENV } from "./_core/env";

export type SmtpEmailResult =
  | { status: "sent"; messageId: string }
  | { status: "skipped"; reason: "smtp-not-configured" | "recipient-missing" }
  | { status: "failed"; reason: string };

export function getSmtpStatus() {
  const configured = Boolean(ENV.smtpHost && ENV.smtpPort && ENV.smtpUser && ENV.smtpPassword && ENV.emailFromAddress);
  return { configured, fromAddress: ENV.emailFromAddress || null, fromName: ENV.emailFromName || null };
}

function createSmtpTransport() {
  return nodemailer.createTransport({
    host: ENV.smtpHost,
    port: ENV.smtpPort,
    secure: ENV.smtpSecure,
    auth: { user: ENV.smtpUser, pass: ENV.smtpPassword },
    connectionTimeout: 8_000,
    greetingTimeout: 8_000,
    socketTimeout: 8_000,
  });
}

export async function verifySmtpTransport(): Promise<{ status: "verified" | "skipped" | "failed"; reason?: string }> {
  if (!getSmtpStatus().configured) return { status: "skipped", reason: "smtp-not-configured" };
  try {
    const transport = createSmtpTransport();
    await transport.verify();
    transport.close();
    return { status: "verified" };
  } catch (error) {
    return { status: "failed", reason: error instanceof Error ? error.message : "SMTP verification failed" };
  }
}

export async function sendOperationalEmail(input: { to: string | null; subject: string; text: string }): Promise<SmtpEmailResult> {
  if (!input.to) return { status: "skipped", reason: "recipient-missing" };
  const smtp = getSmtpStatus();
  if (!smtp.configured) return { status: "skipped", reason: "smtp-not-configured" };
  try {
    const transport = createSmtpTransport();
    const from = ENV.emailFromName ? `${ENV.emailFromName} <${ENV.emailFromAddress}>` : ENV.emailFromAddress;
    const response = await transport.sendMail({ from, to: input.to, subject: input.subject, text: input.text });
    return { status: "sent", messageId: response.messageId };
  } catch (error) {
    const reason = error instanceof Error ? error.message : "SMTP delivery failed";
    return { status: "failed", reason };
  }
}
