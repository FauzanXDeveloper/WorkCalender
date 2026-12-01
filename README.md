# WorkCalender

A private work calendar that emails you before a deadline is due.

Everything runs on GitHub's free tier: the UI is a static React app on GitHub
Pages, tasks live in a file in this repository, and a scheduled GitHub Action
sends the reminder email. There is no server and no database to pay for.

**Live site:** https://fauzanxdeveloper.github.io/WorkCalender/

---

## How it works

```
Browser (GitHub Pages)                    GitHub Actions (every 15 min)
  │                                          │
  │  read / write data/tasks.json            │  read data/tasks.json
  │  via the GitHub Contents API             │  decrypt with TASKS_PASSPHRASE
  │  (encrypted with your passphrase)        │  work out what is due
  │                                          │  send one digest email (Gmail SMTP)
  ▼                                          │  commit data/reminders.json
GitHub repo  ◄───────────── one source of truth ─────────────►
```

| File | Written by | Contents |
| --- | --- | --- |
| `data/tasks.json` | the app | AES-GCM encrypted task list |
| `data/reminders.json` | the Action | which reminders were already sent |
| `data/heartbeat.json` | the Action | daily ping that keeps the cron enabled |

Because the Action never writes `tasks.json` and the browser never writes the
ledger, the two never conflict.

## Features

- Month calendar with priority-coloured deadlines
- Overdue / Due today / Next 7 days panel
- Per-task reminder ladder (1 week, 1 day, 3 hours, 30 min, at due time, custom)
- Email digest with `DUE SOON`, `DUE NOW` and `OVERDUE` badges
- Everything encrypted before it is committed to a public repository
- Light and dark themes, responsive down to phone widths

## One-time setup

### 1. Turn on Pages

Repository → **Settings → Pages → Build and deployment → Source: GitHub Actions**.

The first push to `main` deploys automatically.

### 2. Create an access token

Go to <https://github.com/settings/personal-access-tokens/new> and create a
**fine-grained** token:

- **Repository access:** only `WorkCalender`
- **Permissions:** `Contents: Read and write`
- **Expiration:** whatever you are comfortable with

Open the live site and paste it into the connect screen. The token is kept in
your browser's local storage and is never written to the repository.

### 3. Create a Gmail App Password

Google Account → **Security** → enable 2-Step Verification → **App passwords**
→ generate one for "Mail". It is a 16-character code, not your normal password.

### 4. Add repository secrets and variables

**Settings → Secrets and variables → Actions**

| Kind | Name | Value |
| --- | --- | --- |
| Secret | `GMAIL_USER` | your Gmail address |
| Secret | `GMAIL_APP_PASSWORD` | the 16-character app password |
| Secret | `TASKS_PASSPHRASE` | the same passphrase you use on the site |
| Variable | `NOTIFY_EMAIL` | where reminders are delivered |
| Variable | `TIMEZONE` | optional, defaults to `Asia/Kuala_Lumpur` |

### 5. Test it

Actions → **Due reminders** → **Run workflow** → tick `dry_run` → run.

The log prints the email it *would* send without sending or committing
anything. Untick `dry_run` to send for real.

## Reminder behaviour

- The cron runs every 15 minutes, but GitHub's scheduler is best effort and can
  be late. The script is written to **catch up**, never to skip: if a reminder
  time has passed and it is not in the ledger, it is sent now.
- One digest email per run, not one per task.
- Anything more than **48 hours** past its deadline is dropped, so a broken
  schedule cannot flood your inbox weeks later.
- Marking a task **Done** removes it from the reminder queue and prunes its
  ledger entries.
- A commit to `data/heartbeat.json` happens once a day. GitHub disables
  scheduled workflows after 60 days of repository inactivity, and the heartbeat
  is what prevents that.

## Local development

```bash
npm install
npm run dev        # http://localhost:5173/WorkCalender/
npm test           # encryption + reminder-rule checks
npm run build      # typecheck and production build
```

To click through the whole flow without a real token, run the in-memory
stand-in for the GitHub API:

```bash
npm run mock
# in a second terminal:
echo "VITE_GITHUB_API=http://localhost:8787" > .env.local
npm run dev
```

Any owner/repo/token is accepted there. Delete `.env.local` afterwards — it is
gitignored, but leaving it would point the app at localhost.

You can also run the reminder script locally:

```bash
GH_TOKEN=... REPO=FauzanXDeveloper/WorkCalender TASKS_PASSPHRASE=... \
NOTIFY_EMAIL=you@example.com npm run remind:dry
```

## Security notes

- The repository is public, so `data/tasks.json` is readable by anyone — but it
  contains ciphertext only. The passphrase is never committed.
- **There is no password reset.** If you lose the passphrase, the task file
  cannot be recovered. Changing it means decrypting and re-encrypting with a
  new salt.
- The token and passphrase live in your browser at runtime. Malware or a
  malicious extension on your machine could read them. That is inherent to a
  backend-less design, not something this app can prevent.
- Commit messages are deliberately generic (`calendar: add task`) so task titles
  never appear in the public history.
- Losing the token only loses write access — the data is safe on GitHub.

## Troubleshooting

| Symptom | Cause |
| --- | --- |
| "GitHub rejected the token" | PAT expired, or missing `Contents: Read and write` |
| Reminder never arrives | `NOTIFY_EMAIL` unset, or the App Password is wrong — check the Action log |
| "TASKS_PASSPHRASE does not decrypt" | the secret differs from what the app encrypted with |
| Site shows a 404 | Pages source is not set to **GitHub Actions** |
| Edits fail with a conflict | another write landed first; the app re-reads and retries automatically |
