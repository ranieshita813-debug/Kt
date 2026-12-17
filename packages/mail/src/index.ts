/*──────────────────────── @kt/mail ────────────────────────────
 * Mail abstraction for Kt applications: pluggable transports and
 * Mailable classes. Dependency-free — works in Node and the browser.
 *
 *   import { createMailer, MemoryTransport, Mailable } from '@kt/mail';
 *
 *   const mailer = createMailer(new MemoryTransport());
 *   await new WelcomeMail({ name: 'Ada' }).send(mailer);
 * ─────────────────────────────────────────────────────────────*/

export interface Attachment {
  filename: string;
  contentType: string;
  content: Buffer | string;
}

export interface MailOptions {
  from?: string;
  to: string | string[];
  cc?: string | string[];
  bcc?: string | string[];
  subject: string;
  text?: string;
  html?: string;
  attachments?: Attachment[];
  headers?: Record<string, string>;
}

export interface MailTransport {
  send(options: MailOptions): Promise<void>;
}

export interface Mailer {
  send(options: MailOptions): Promise<void>;
}

/** In-memory transport: stores every message in `messages` (testing/dev). */
export class MemoryTransport implements MailTransport {
  public readonly messages: MailOptions[] = [];

  async send(options: MailOptions): Promise<void> {
    this.messages.push({ ...options });
  }
}

/** Console transport: logs every message to stdout (dev/staging). */
export class ConsoleTransport implements MailTransport {
  async send(options: MailOptions): Promise<void> {
    const attachments = (options.attachments ?? []).map((a) => ({
      filename: a.filename,
      contentType: a.contentType,
      size: typeof a.content === 'string' ? Buffer.byteLength(a.content) : a.content.length,
    }));
    console.log('[kt/mail] Outgoing email:');
    console.log(
      JSON.stringify(
        {
          from: options.from,
          to: normalizeTo(options.to),
          cc: options.cc ? normalizeTo(options.cc) : undefined,
          bcc: options.bcc ? normalizeTo(options.bcc) : undefined,
          subject: options.subject,
          text: options.text,
          html: options.html ? `<${options.html.length} bytes>` : undefined,
          attachments,
          headers: options.headers,
        },
        null,
        2
      )
    );
  }
}

/** Create a mailer bound to a transport. */
export function createMailer(transport: MailTransport): Mailer {
  return { send: (options: MailOptions) => transport.send(options) };
}

/**
 * Base class for mailables. Subclasses implement `build()` returning MailOptions.
 * Call `mailable.send(mailer)` to deliver.
 */
export abstract class Mailable {
  constructor(public data: Record<string, unknown> = {}) {}

  abstract build(): MailOptions | Promise<MailOptions>;

  async send(mailer: Mailer): Promise<void> {
    await mailer.send(await this.build());
  }
}

/** Send a single message through a mailer. */
export async function sendMail(mailer: Mailer, options: MailOptions): Promise<void> {
  await mailer.send(options);
}

/** Normalize a recipient field to a string array. */
export function normalizeTo(to: string | string[]): string[] {
  return Array.isArray(to) ? to : [to];
}

export default { createMailer, MemoryTransport, ConsoleTransport, Mailable, sendMail, normalizeTo };
