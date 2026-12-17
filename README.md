<p align="center">
    <img src="./cereal-app/public/cereal.svg" width="400" alt="CEREAL's logo">
</p>
<hr>

## Where am I ?

CEREAL _(or, Cepro Examens Regroupement Encadrement Administration Logistique)_ is an application developed by the [CePro] at [EPFL].

In short terms, it's a big application used to manage everything that concerns exams at EPFL.

It is used by students, teachers, assistants, employees, but mainly, exams coordinators (CePro, Repro, SAC, ...)

## Bugs / Features requests

If you found a bug in the application or want to submit a new feature idea, please open an [issue] on this repository.

Your issue have to be clear, concise, and with the correct tags and prefix. If not, it may be refused.

## Table Of Contents

- [Where am I ?](#where-am-i-)
- [Bugs / Features requests](#bugs--features-requests)
- [Table Of Contents](#table-of-contents)
- [Features](#features)
  - [For all users](#for-all-users)
  - [For the Repro](#for-the-repro)
  - [For the SAC](#for-the-sac)
  - [For the admins of the application](#for-the-admins-of-the-application)
- [Technologies](#technologies)
- [How to run ?](#how-to-run-)
- [Testing emails locally](#testing-emails-locally)
- [Prisma migrations](#prisma-migrations)
- [How to deploy ?](#how-to-deploy-)
- [Project structure](#project-structure)
- [Contributing](#contributing)
- [Contributors](#contributors)

## Features

### For all users

- Exams registration
- Deferred exams registration & absence submission
- Exams printing registration

### For the Repro

- See the printing calendar
- Manage exams printing status (toPrint, printing, finished, ...)
- Easily manage their printing schedule

### For the SAC

- See all absences and registrations for deferred exams
- Easily open absences files
- Visual way to validate (or not) absences and registrations, making the coordination with the CePro easier.

### For the admins of the application

- See & manage all exams registered to CePro' services
- Validate exams files before being sent for printing to the Repro
- Email notifications for basically everything
- Admin interface
- Impersonation

## Technologies

- [Next.js]
- [MySQL]
- [Docker] for containerization
- [TanStack Table]
- [FullCalendar]
- [Ansible] for deployment, OPS configuration available on [CEREAL.ops]
- [Next-Auth] for authentication & authorization using Entra ID
- [phpMyAdmin] to manage the database visually

## How to run ?

1. Clone this repository
2. Rename the `env.example` file into `.env`
3. Insert your valid data in the `.env` file
4. Run `make up`
5. Go to http://localhost:3000/

## Testing emails locally

In development, emails are not sent by default (`MAIL_ENABLED=false`). To test them, a [Mailpit] container (started with `make up`) catches every email sent by the app: nothing reaches real people.

1. Set these values in your `.env` MAIL_SMTP_HOST must be the name of the mailpit container:

   ```env
   MAIL_SMTP_HOST=cereal-mailpit
   MAIL_AUTH_USER=dev
   MAIL_AUTH_PASS=dev
   MAIL_FROM_EMAIL=noreply@example.com
   MAIL_DEFERRED_AUTH_USER=deferred
   MAIL_DEFERRED_AUTH_PASS=deferred
   MAIL_DEFERRED_FROM_EMAIL=noreply-deferred@example.com
   MAIL_ENABLED=true
   ```

   The `MAIL_DEFERRED_*` variables are the second SMTP account, used for the emails about deferred exams (each template declares its account in `app/lib/mail/templates.ts`). Mailpit accepts any credentials: use a different sender address to check which account sent an email.

2. Restart the containers: `make up`
3. Trigger an action that sends an email (e.g. register an exam for printing)
4. Open http://localhost:8025/ to see the emails

WARNING: never set `MAIL_ENABLED=true` with real SMTP credentials in development, otherwise the emails will really be sent.

## Prisma migrations

WARNING: Those commands use the running docker containers, so make sure that the containers are up and running before using them !

After making changes in `prisma/schema.prisma`, run `make migration name=name_of_migration` to create the migration and regenerate the Prisma client.

If your migration can not be generated entirely using Prisma (e.g for triggers), run `make migration-draft name=name_of_migration`, add the missing SQL queries manually in the generated SQL file, then `make migration name=name_of_migration` to apply.

If you just pulled new features and that changes have been made to the Prisma schema, run `make db-sync` to synchronize with the current schema.

## How to deploy ?

If you are meant to deploy the application in test or production, please refer to the Ansible OPS configuration, available on [CEREAL.ops]

## Project structure

Vertical slices in a modular monolith: the code is grouped by area, then by feature.

```
cereal-app/src/
├── app/          # Next.js routes only (pages, API routes)
├── areas/        # business code
│   ├── admin/            # settings
│   ├── archiving/        # digital-archiving
│   ├── crep/             # calendar, register, exams, stats
│   ├── deferred-exams/   # registration, absences, tracking, sessions
│   └── exams/            # table, stats, registration
├── components/   # shared UI (ui, forms, layout, auth)
├── lib/          # infrastructure (auth, prisma, mail, epfl, dates, files...)
└── types/        # global types only
```

An area holds a `shared/` folder and one folder per feature. Both use the same names:

```
components/  server/ (server-only)  utils/ (pure logic)  __tests__/
actions.ts ("use server")  schemas.ts  mail.ts  types.ts
```

Rules:

- Imports go `app → areas → lib / components / types`.
- A feature never imports another feature: shared code goes to the area's `shared/`.
- `shared/` never imports a feature.
- Between areas, only `shared/` is imported, and only for the areas listed in `areaDeps` (`eslint.config.mjs`).
- Components are PascalCase, every other file and folder is kebab-case.

The area rules (`...areaZones` in `eslint.config.mjs`) are disabled until the TODOs of the refactor are done.

## Contributing

If you are willing to contribute to this project in any way, please do ! But respect these few rules first.

1. Your changes have to be made on a specific branch with a clear name, for example `feature/loading-spinner-after-submitting-exams`
2. You have to make a [Pull Request] on the `main` branch.
3. The title & description of the PR must be clear and clean, describing everything about what you did.
4. Assign the PR to the person who is the most likely to review it properly.

## Contributors

<!-- ALL-CONTRIBUTORS-LIST:START - Do not remove or modify this section -->
<!-- prettier-ignore-start -->
<!-- markdownlint-disable -->
<table>
  <tbody>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://panseri.dev/"><img src="https://avatars.githubusercontent.com/u/30987143?v=4&size=100" width="100px" height="100px" alt="Azecko"/><br /><sub><b>Azecko</b></sub></a><br /><a href="#code-Azecko" title="Code">💻</a> <a href="#bug-Azecko" title="Bug reports">🐛</a> <a href="#design-Azecko" title="Design">🎨</a> <a href="#data-Azecko" title="Data">🔣</a> <a href="#doc-Azecko" title="Documentation">📖</a> <a href="#ideas-Azecko" title="Ideas, Planning, & Feedback">🤔</a> <a href="#projectManagement-Azecko" title="Project Management">📆</a> <a href="#review-Azecko" title="Reviewed Pull Requests">👀</a> <a href="#test-Azecko" title="Tests">⚠️</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/KedroX"><img src="https://avatars.githubusercontent.com/u/44971905?v=4&size=100" width="100px" height="100px" alt="Ludovic Bonivento"/><br /><sub><b>Ludovic Bonivento</b></sub></a><br /><a href="#code-KedroX" title="Code">💻</a> <a href="#bug-KedroX" title="Bug reports">🐛</a> <a href="#ideas-KedroX" title="Ideas, Planning, & Feedback">🤔</a> <a href="#projectManagement-KedroX" title="Project Management">📆</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/alessdangelo"><img src="https://avatars.githubusercontent.com/u/61836900?v=4&size=100" width="100px" height="100px" alt="aless / fi"/><br /><sub><b>aless / fi</b></sub></a><br /><a href="#code-alessdangelo" title="Code">💻</a> <a href="#bug-alessdangelo" title="Bug reports">🐛</a> <a href="#ideas-alessdangelo" title="Ideas, Planning, & Feedback">🤔</a> <a href="#projectManagement-alessdangelo" title="Project Management">📆</a> <a href="#design-alessdangelo" title="Design">🎨</a></td>
      <td align="center" valign="top" width="14.28%"><a href="http://alexisrojas.ch"><img src="https://avatars.githubusercontent.com/u/86573684?v=4&size=100" width="100px" height="100px" alt="Alexis Rojas"/><br /><sub><b>Alexis Rojas</b></sub></a><br /><a href="#code-Alexis1476" title="Code">💻</a> <a href="#ideas-Alexis1476" title="Ideas, Planning, & Feedback">🤔</a> <a href="#design-Alexis1476" title="Design">🎨</a> <a href="#test-Alexis1476" title="Tests">⚠️</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/a-zurcher"><img src="https://avatars.githubusercontent.com/u/52360674?v=4&size=100" width="100px" height="100px" alt="Alexandre Zürcher"/><br /><sub><b>Alexandre Zürcher</b></sub></a><br /><a href="#design-a-zurcher" title="Design">🎨</a> <a href="#code-a-zurcher" title="Code">💻</a></td>
    </tr>
  </tbody>
</table>

<!-- markdownlint-restore -->
<!-- prettier-ignore-end -->

<!-- ALL-CONTRIBUTORS-LIST:END -->

[Ansible]: https://docs.ansible.com/
[CePro]: https://cepro.epfl.ch/
[CEREAL.ops]: https://github.com/EPFL-CePro/CEREAL.ops/
[Docker]: https://docker.com/
[EPFL]: https://epfl.ch/
[FullCalendar]: https://fullcalendar.io/
[issue]: https://github.com/EPFL-CePro/CEREAL/issues/new/
[Mailpit]: https://mailpit.axllent.org/
[MySQL]: https://mysql.com/
[Next-Auth]: https://next-auth.js.org/
[Next.js]: https://nextjs.org/
[phpMyAdmin]: https://phpmyadmin.net/
[Pull request]: https://github.com/EPFL-CePro/CEREAL/pulls/
[TanStack Table]: https://tanstack.com/table/latest/
