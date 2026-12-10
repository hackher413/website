# Hack(H)er413 Website

Website and dashboard for [Hack(H)er413](https://www.hackher413.com), a collegiate hackathon at UMass Amherst.

## What's inside

- **Public site:** about, FAQ, schedule, sponsors, team, and winners
- **Applicant portal:** apply, track your status, and upload a resume
- **Organizer dashboard:** review applications, event check-in, and the hardware lab

## Tech stack

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS · Clerk (auth) · Neon Postgres + Drizzle ORM · Resend (email) · Vercel Blob (uploads) · Vercel (hosting)

## Getting started

```bash
npm install
cp .env.example .env.local   # fill in values; see docs/env.md
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Never commit `.env` files. Real secret values live in the team vault and in Vercel.

## Common commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the local dev server |
| `npm run build` / `npm start` | Production build and serve |
| `npm run lint` / `npm test` | Lint and run tests |
| `npm run db:generate` / `npm run db:migrate` | Create and apply database migrations |
| `npm run db:studio` | Browse the database |
| `npm run email:test -- you@example.com` | Send a test email |

## Documentation

- [docs/env.md](docs/env.md): environment variables and service setup (Clerk, Neon, Resend, Vercel)
- For the full onboarding and operations guide, check the Hack(H)er413 Tech folder in the Google Drive.
