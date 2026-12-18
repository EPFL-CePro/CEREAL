# Mail module

Sends the emails of the app from templates. The default content of each template is in the code, and an admin can customize it in the admin page (`/admin`).

## Files

| File               | Role                                                                                                              | Who uses it                   |
| ------------------ | ----------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| `send-template.ts` | `sendTemplatedMail(key, context, attachments?)`: the entry point                                                  | The `mail.ts` of each feature |
| `templates.ts`     | `EMAIL_TEMPLATES` (default content, placeholders, account) and `resolveTemplate` (customized template or default) | Everyone (client-safe)        |
| `render.ts`        | `{{token}}` replacement                                                                                           | Internal                      |
| `send.ts`          | `sendMail` (nodemailer) and `isMailEnabled`                                                                       | Internal                      |
| `accounts.ts`      | SMTP accounts (`default`, `deferred_exams`) and their env variables                                               | Internal                      |

The admin page edits the templates with `areas/admin/settings/actions.ts`.

ESLint enforces the last column: the internal files can't be imported outside this folder, and the UI (`.tsx`, `app/components`) can't import anything that sends an email.

## Sending an email

Each feature has its own `app/lib/<feature>/mail.ts` (`server-only`), with one function per email:

```ts
export async function sendThingEmail(email: ThingEmail): Promise<MailResult> {
  return sendTemplatedMail("thing_template", {
    examCode: email.examCode,
    "registrant.email": email.registrantEmail,
  })
}
```

- It receives a DTO with the data already resolved (no DB read or business rule there): the action or route prepares it.
- It fills the placeholders of the template and returns the `MailResult`.

The caller is a server action or an API route, never a component.

## `MailResult`: nothing throws

```ts
{ status: "sent"; mail } | { status: "disabled" } | { status: "failed" }
```

- `sent`: `mail` holds what was really sent (to, cc, subject, body).
- `disabled`: emails are off (see below).
- `failed`: template unreadable, SMTP account not configured or SMTP error. The details are logged.

The caller saves its data first, then sends the email. When the status is not `sent`, it shows a warning to the user (`ActionResult.warning`), e.g. "…but the confirmation email could not be sent."

## Templates

- **Default content:** in `EMAIL_TEMPLATES` (`templates.ts`). To add an email, add a key there with its `section`, `name`, `placeholders` and `defaults`, and its `account` if it is not `default`.
- **Customized content:** the `email_template` table only holds the templates an admin made different from the default (a `null` field falls back to the default). Saving content identical to the default, or "Reset to default", deletes the row. There is no sync between the code and the DB.
- **Placeholders:** `{{token}}` in the subject, body, to, cc and reply-to. An unknown or empty token becomes an empty string.

## Configuration

- `MAIL_SMTP_HOST`, plus `MAIL_AUTH_USER` / `MAIL_AUTH_PASS` / `MAIL_FROM_EMAIL` for the `default` account, and `MAIL_DEFERRED_*` for the `deferred_exams` account.
- Emails are always sent outside development. In development, only with `MAIL_ENABLED=true`.
- `CEREAL_ENV=test` adds `TEST - ` in front of the subject.
- To test locally with Mailpit, see [Testing emails locally](../../../README.md#testing-emails-locally).
