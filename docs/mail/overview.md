---
title: Mail
description: Pluggable mail transports and Mailable classes.
---

# Mail — `@kt/mail`

Pluggable mail transport and `Mailable` classes. Dependency-free — works in
Node and the browser.

## Install

Part of the Kt monorepo (`packages/mail`); no external dependencies.

## Basic usage

```ts
import { createMailer, MemoryTransport, Mailable } from '@kt/mail';

const mailer = createMailer(new MemoryTransport()); // or ConsoleTransport()

class WelcomeMail extends Mailable {
  build() {
    return {
      from: 'App <no-reply@example.com>',
      to: this.data.email,
      subject: 'Welcome!',
      text: `Hello, ${this.data.name}!`,
      html: `<h1>Hello, ${this.data.name}!</h1>`,
    };
  }
}

await new WelcomeMail({ email: 'ada@example.com', name: 'Ada' }).send(mailer);
```

## Transports

| Transport | Use |
|-----------|-----|
| `MemoryTransport` | Stores messages in `transport.messages` — ideal for tests and local dev |
| `ConsoleTransport` | Logs each message to stdout — ideal for staging without a real SMTP server |
| Custom | Implement `MailTransport` (`send(options) => Promise<void>`) and wire any SMTP/sendmail/SES provider |

```ts
class SmtpTransport implements MailTransport {
  async send(options) {
    // send via nodemailer, SES, etc.
  }
}
const mailer = createMailer(new SmtpTransport());
```

## Helpers

- `sendMail(mailer, options)` — send a one-off message.
- `normalizeTo(to)` — normalize `string \| string[]` recipients.

## Mailable class (CLI)

```bash
kt make:mail WelcomeMail
```

Creates `app/Mail/WelcomeMail.ts` — extend `Mailable`, implement `build()`,
then `mail.send(mailer)`.

## Options (`MailOptions`)

`from`, `to`, `cc`, `bcc`, `subject`, `text`, `html`, `attachments`
(`{ filename, contentType, content }`), `headers`.
