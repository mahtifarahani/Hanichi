<div align="center">

<img src="frontend/public/favicon.svg" width="96" height="96" alt="Hanichi" />

# Hanichi · هنی‌چی

**"Hanichi?" means "what else?" in the Araki dialect of Persian.**
What else do you want to learn? Whatever it is, Hanichi builds you a personal path and walks it with you every day.

An AI personal learning companion · Persian and right-to-left from the ground up · Open source and self-hostable

<br/>

<img src="frontend/public/avatars/avatar-01.svg" width="48" alt="" />
<img src="frontend/public/avatars/avatar-03.svg" width="48" alt="" />
<img src="frontend/public/avatars/avatar-05.svg" width="48" alt="" />
<img src="frontend/public/avatars/avatar-07.svg" width="48" alt="" />
<img src="frontend/public/avatars/avatar-09.svg" width="48" alt="" />

</div>

---

## Why Hanichi?

Learning isn't the hard part — **keeping at it** is. A docs link, a PDF book, or just a sentence like "I want to learn React" is enough. Hanichi assesses your level, maps the concepts, plans your days, writes lessons, builds exercises and flashcards, records a podcast for you, and gets to know you better after every session. All you do is open the **Today** page each day.

> Not another chatbot — a **private tutor with a memory**, with a plan, follow-up, and classmates.

---

## ✨ Everything at a glance

### 🎯 Start from anywhere
- **A link, a topic, a PDF or plain text**: it reads and cleans up documentation, or suggests sources on its own.
- **Ideas made for you**: fresh daily suggestions based on what you know, where you're weak and what you're studying now — each with the reason it fits you.
- **"Has someone already built this?"**: before you create a new project, it finds similar groups so you can join them or take your own copy instead of starting from scratch.

### 🧭 It gets to know you
- **Learning personality**: a few short questions about your time, style and how serious you are.
- **Adaptive level assessment**: questions get harder or easier based on your answers.
- **Concept map**: "you know it / partly / not yet", prerequisites, and bridges from things you already know.
- **Learner memory**: after every session it updates your strengths, weak spots and real habits, and uses them in every lesson and exercise. You can see and edit all of it.

### 📅 Just "Today", every day
- A daily plan sized to the time you actually have; step-by-step progress; a daily progress ring.
- Lessons and exercises for the next few days are prepared ahead of time, so you never wait.

### 📖 A reader built for studying
- Light, paper (sepia), night and high-contrast themes; adjustable font, size, spacing and column width.
- Multi-colour highlights, notes, "didn't get this", "read again later", **"Ask"** about the passage, make a flashcard, translate and simplify.

### 🧠 Many ways to learn
| | |
|---|---|
| 🃏 **FSRS flashcards** | Science-based review scheduling; cards are created from your highlights and notes |
| ✍️ **Daily quiz** | Multiple choice, fill-in-the-blank and short answers, graded with AI feedback |
| 💻 **Coding exercises** | Code editor, test runs and AI code review (JavaScript, TypeScript, Python) |
| 🌍 **Real-world examples** | Finds a real example from the web for each concept |
| 🗣️ **Feynman technique** | "Explain it simply" — the AI finds the gaps in your understanding |

### 🎧 A podcast for every step
Turn any step into a two-voice Persian conversation — a host and a guest with natural voices, a chat-style synced transcript, and jump-to-any-line. The speech engine (Piper) runs on your own server.

### 🔥 Motivation and progress
- **GitHub-style heatmap**, streaks, and a chart of minutes studied.
- **20 badges** for good habits — from "Early Bird" to "Code Craftsman".

<p align="center">
<img src="frontend/public/badges/streak_7.svg" width="56" alt="" />
<img src="frontend/public/badges/code_craftsman.svg" width="56" alt="" />
<img src="frontend/public/badges/ahead_of_schedule.svg" width="56" alt="" />
<img src="frontend/public/badges/comeback_kid.svg" width="56" alt="" />
</p>

### 👥 Groups — learn together
- **Explore groups** by category (languages, programming, science, math, art, business, personal growth, exam prep…) and sort by popularity, rating or newest.
- **Public or private**: private groups show limited information and you get in with a **join request** approved by a manager.
- **Search** by name, **8-character group code** or the creator's `@handle`; **ratings and reviews** from 1 to 5 stars.
- **Turn any project into a group**; managers set and edit the steps and changes reach everyone.
- **Shared, complete content**: a group's lessons and exercises are generated once, in full, and everyone sees the same material; flashcards and quizzes stay personal.
- **Managers see each member's progress** (and, if they allow it, members see each other's).
- **"Make a copy for me"**: take an independent personal copy of any group project.

### 💬 Messaging, comments and notifications
- **Realtime group and direct chat** (WebSocket) — only with people you share a group with, so no spam.
- **Comments and questions on every step**, with a "managers only" option, replies and "resolved".
- **In-app notifications** for join requests, answers to your questions, plan changes, a finished podcast and more.

### 🔌 Bring your own model (MCP)
- Hanichi ships an **MCP server**: Claude Code, Codex, Antigravity, Grok or any other MCP agent can create projects, generate the next days' lessons and exercises, and work through the AI job queue with your own model — with copy-paste setup commands for each.
- The dashboard tells you how many days ahead you're prepared and reminds you to reconnect when needed.
- **Three model tiers** (strong, medium, light) with any OpenAI-compatible provider; API keys are stored encrypted.

### 🪪 Public profile
Original avatars, a bio, a public handle (`/u/handle`), and control over whether your badges, streak, heatmap and projects are visible.

### 🛡️ Admin panel & Admin MCP
- Built in [`admin/`](admin/) with `@bonyad/ui` and `@bonyad/ravand` (`v0.14.1`), with a mobile bottom navigation, served at `/admin/` behind role-based access control (`moderator`, `admin`, `super_admin`), CSRF origin checks, login throttling, and an append-only audit log.
- **Full operations suite**: KPI & timeseries dashboards (`@tanstack/charts`), user/session/suspension management, project & source retry queue, group & comment moderation, AI usage & River background job controls, broadcast announcements, and system health.
- **Keyboard-first UX**: built-in `⌘K`/`Ctrl+K` command palette, `G` + key page navigation (`G D`, `G U`, `G P`, …), `?` shortcuts overlay, table navigation (`/` search, `J`/`K`/`X`/`Enter`), and `⌘S` form submission powered by `@tanstack/react-hotkeys`.
- **Dedicated Admin MCP server** at `/mcp/admin` (Streamable HTTP JSON-RPC 2.0): exposes 24 admin tools and 2 resources (`hanichi-admin://overview`, `hanichi-admin://health`) using isolated, scoped `hca_` tokens (`read`, `moderate`, `ops`, `write`) with live role/suspension checks and full audit logging — plus copy-paste client setup snippets for Claude Code, Codex, Antigravity, and Cursor in the panel.
- Promote your first super admin safely via CLI (or `ADMIN_BOOTSTRAP_USER_ID` when no active `super_admin` exists; never hardcoded in git):
  ```sh
  # Docker Compose
  docker compose -f deploy/docker-compose.yml exec backend /app/admin promote --email you@example.com --role super_admin
  # Local dev
  set -a; source .env; set +a; cd backend && go run ./cmd/admin promote --email you@example.com --role super_admin
  ```

### 🎨 Designed for Persian
True right-to-left with correct handling of mixed Persian/English text, a choice of Persian fonts, light and dark themes, quick interruptible animations (respecting "reduce motion"), and a mobile layout with a bottom tab bar.

---

## 🚀 Self-host

```sh
cp .env.example .env    # set POSTGRES_PASSWORD and AI_MASTER_KEY
make up                 # http://<server>:8088
```

Everything comes up with Docker Compose: the database (Postgres + pgvector), the back-end, the background job worker, the web app (`/`), the admin panel (`/admin/`), the Admin MCP endpoint (`/mcp/admin`), and the speech engine. Add model keys in the in-app settings, or connect your own model over MCP.

### Development

```sh
make setup      # dependencies (frontend, admin, backend) + gitleaks hook + create .env
make dev        # Postgres in Docker + back-end :8080 + front-end :5173 + admin :5174/admin/
make dev-admin  # run only the admin panel dev server (http://localhost:5174/admin/)
make gen        # regenerate server code, database layer and front-end client from api/openapi.yaml
make check      # run Go vet/tests, frontend checks, admin checks (tsc, oxlint, ravand, bonyad-ui doctor)
```

The API contract is written first (`api/openapi.yaml`) and both server and client code are generated from it. Full product and architecture plan: [docs/PLAN.md](docs/PLAN.md)

## 🧱 Tech stack

| | |
|---|---|
| Back-end | Go · chi · oapi-codegen · pgx · sqlc · goose · River (background jobs) |
| Front-end | React · Vite · TypeScript · TanStack Router & Query · Tailwind v4 · react-aria · tailwind-variants |
| Admin panel | React · Vite · `@bonyad/ui` · `@bonyad/ravand` · TanStack Router, Query, Charts & Hotkeys · Tailwind v4 |
| Data | Postgres 17 · pgvector · pg_trgm |
| Realtime | WebSocket + Postgres LISTEN/NOTIFY |
| AI & MCP | Any OpenAI-compatible provider, 3 model tiers · Learner MCP (`/mcp`) & Admin MCP (`/mcp/admin`) · Piper TTS |
| Runtime | Docker Compose · nginx |
| Quality | oxlint · oxfmt · `@bonyad/ravand-mcp` (`ravand check`) · `@bonyad/ui-mcp` (`bonyad-ui doctor`) · gitleaks |

## 🔒 Security and privacy

- Hosted on your own server; speech is synthesised on your own server too.
- API keys are stored encrypted and are never sent back to the browser.
- Admin APIs enforce live role/permission checks, CSRF `Origin` / `Sec-Fetch-Site` validation, login rate-limiting, `Cache-Control: no-store`, and an append-only audit log.
- Admin MCP tokens (`hca_`) are strictly isolated from learner MCP tokens (`hcp_`) and require both token scope and live staff permissions.
- User emails are never shown on any public page, group or chat.
- `.env`, keys, uploaded files and licensed fonts are never committed; gitleaks runs on every commit and in CI.
