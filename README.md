# Onepager resume maker
A free resume builder based on Jake's resume, with 121 layouts, 82 of them Jake variations. Drag the degree, duration, place or CGPA to any line and side, or hide it.

- **Layouts:** 121 ready ones, a shuffle button with locks, and controls for fonts, spacing, headings, colour and columns
- **Downloads:** PDF, Word, LaTeX (works in Overleaf), plain text, Markdown, web page, JSON Resume
- **Imports:** PDF, Word, LaTeX, JSON Resume, pasted text
- **Help:** writing checks, job match, fit to one page, read the PDF back as an application portal would, AI rewording
- **Extras:** cover letters, job tracker, saved versions, share links, optional login that syncs many resumes

## Run it
```
npm install
npm run dev
```
`npm run build` writes the static site to `dist/`. Vercel publishes every push to `main` at https://onepager-resume.vercel.app. GitHub Pages also works: run the "Publish site" workflow by hand.

## Turn on login
Without this step everything works, but resumes stay in one browser.
1. Create a free project at [supabase.com](https://supabase.com/dashboard/new).
2. Open **SQL Editor**, paste `supabase/schema.sql` and press Run.
3. Under **Authentication > URL Configuration**, set the Site URL to the address of your site.
4. Put the Project URL and the **publishable** (or `anon`) key into `public/config.json` and push. That key is meant to be public; row-level security keeps each person's resumes private. Never put the `service_role` or secret key there.

Supabase's built-in email only delivers to members of your Supabase team, two messages an hour. So that other people can sign up, turn off **Confirm email** (Authentication > Sign In / Providers > Email), or connect your own SMTP server, which password resets also need.

## Tests
| Command | Checks |
| --- | --- |
| `npm test` | import, export, scoring, sync rules |
| `npm run test:e2e` | the built site in a real browser (needs Playwright and poppler) |
| `npm run test:layouts` | every layout: one page, no overlaps, PDF matches the screen, text in reading order |
| `npm run test:account` | login and sync |

**Testing login** needs a local Postgres with `supabase/schema.sql`, plus `supabase/gotrue` on port 9999 and `postgrest/postgrest` on port 3000 sharing one `JWT_SECRET`, which you also pass to the test.

See [NOTICE.md](NOTICE.md) for credits.
