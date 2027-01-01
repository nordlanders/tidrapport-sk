import nodemailer from 'npm:nodemailer@11.4.1';
import { smtpTransportOptions, type SmtpSettings } from './email-config.ts';

export interface EmailMessage { to: string; subject: string; text: string }

export async function sendViaSmtp(settings: SmtpSettings, password: string | null, message: EmailMessage): Promise<void> {
  const transport = nodemailer.createTransport(smtpTransportOptions(settings, password));
  try {
    await transport.sendMail({
      from: { name: settings.senderName, address: settings.senderAddress },
      to: message.to, subject: message.subject, text: message.text,
    });
  } finally {
    transport.close();
  }
}
