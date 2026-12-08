# My Hub

A personal, modular dark-mode web application hub hosted via Docker Compose and secured with built-in password authentication.

## Architecture

- **Frontend (`web/`):** React + Vite + TypeScript SPA served by Nginx on host port `8081` (configurable via `WEB_PORT`)
- **Backend (`server/`):** Node.js + Express + TypeScript REST API on internal port `4000` with `scrypt` password auth, `HttpOnly` signed sessions, and login rate limiting
- **Database (`db`):** PostgreSQL 16 with persistent Docker volume (`myhub_pgdata`)

## Navigation & Use Cases

1. **Association Solitaire** — Word-category solitaire puzzle game inspired by *Solitaire Associations: Words*, featuring 18 curated Easy/Medium/Hard/Mega puzzles (up to 70-card boards), Classic Move-Limit & Relaxed modes, Undo, Hints, and PostgreSQL run/stats persistence.
2. **Fitness & Meals** — Metric workout & calorie tracker with full P/C/F macros, 30 Austrian starter meals, interactive monthly calendar, workout exercise breakdowns (sets, reps, `kg`), per-exercise calorie estimation, and reusable past workouts.
3. **Projects** — Personal project planner with tasks, nested subtask checklists, List view, and a 5-column drag-and-drop Kanban board (`Backlog`, `To Do`, `In Progress`, `Review`, `Done`).
4. **Notes** — Split-pane personal markdown notes studio with categories, tags, pinning, archiving, live preview, and auto-save.
5. **Todo** — Fast personal todo checklist with priorities, due dates, Today/Overdue filters, and 1-click completion.
6. **Quick Drop** — Encrypted PC ↔ Phone text clipboard & file drop (AES-256-GCM at rest, UUID storage outside Nginx, TTL auto-expiry, burn-after-read, 50 MB/file & 500 MB quota).
7. **Video Vault** — Offline Instagram Reels, YouTube Shorts, and TikTok archive (`yt-dlp` + `ffmpeg` local MP4s, categories like Workouts & Meals, loop & playback-speed player, personal notes, optional encrypted cookies).
8. **Home** — Personal hub landing page with live stats across all modules.

## Running Locally with Docker

```bash
docker compose up --build -d
```

Then open [http://localhost:8081](http://localhost:8081).

## Deploying to `me.feurstein.app` (Cloudflare Tunnel)

See [DEPLOYMENT.md](./DEPLOYMENT.md) for `.env` security setup and Cloudflare Tunnel configuration alongside existing host applications.

## Project Status

See [STATUS.md](./STATUS.md) for current milestone progress and changelog.
