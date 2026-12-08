# My Hub — Project Status

**Repository:** https://github.com/LoWesT1337/myhub  
**Last Updated:** 2026-12-08

## Milestone Tracker

| Milestone | Scope | Status |
| --- | --- | --- |
| M1: Foundation & Docker Setup | Git repo, Docker Compose (`web`, `api`, `db`), project docs | Done |
| M2: Backend & Database | Express + TypeScript API, PostgreSQL migrations, 12 seeded puzzles, stats endpoints | Done |
| M3: Frontend & Association Solitaire | Sleek dark-mode My Hub shell, Home landing page, full Association Solitaire game (Undo, Hint, Classic/Relaxed) | Done |
| M4: Verification & Release | Docker Compose build/boot, DB & API checks, engine unit tests, live verification | Done |
| M5: Bigger Association Solitaire Puzzles | Larger boards and puzzle packs with more cards per category and more categories per puzzle | Done |
| M6: Workouts & Calorie Tracking | New page with workout logging, calorie tracking, calendar view, and PostgreSQL meals database | Done |
| M10: Internet Access (High Priority) | Built-in auth/password gate, port 8081 isolation, `me.feurstein.app` proxy & Cloudflare Tunnel deployment setup | Done |
| M7: Planned Projects & Kanban | New page for projects, tasks, subtasks, and a Kanban board backed by PostgreSQL | Done |
| M8: General Notes | New page for personal markdown/general notes persisted in PostgreSQL | Done |
| M9: Simple Todo List | New page for a lightweight personal todo checklist persisted in PostgreSQL | Done |
| M11: Quick Drop (Clipboard & File Share) | Encrypted PC ↔ Phone text clipboard & file drop with AES-256-GCM at rest, UUID storage, TTL auto-expiry, burn-after-read, and quota limits | Done |
| M12: Video Vault (Instagram Reel Archive) | Self-hosted categorized video archive (`yt-dlp` + `ffmpeg` local MP4 downloads, HTTP Range streaming, loop/speed player, categories like Workouts & Meals) | Done |

## Changelog

- **2026-12-06 (M1):** Initialized repository, Docker Compose topology, and project documentation.
- **2026-12-06 (M2):** Built Express + TypeScript API (`server/`), PostgreSQL schema migrations (`solitaire_puzzles`, `solitaire_runs`), 12 curated Easy/Medium/Hard Association Solitaire puzzles, and health/puzzles/stats/runs endpoints.
- **2026-12-06 (M3):** Built dark-mode My Hub React + Vite + TypeScript frontend (`web/`), modular app registry, Home landing page, and full Association Solitaire game with drag-and-drop, click-to-move, double-click smart-send, Undo, Hint, Classic/Relaxed modes, and PostgreSQL run persistence.
- **2026-12-06 (M4):** Verified full Docker Compose stack (`db`, `api`, `web`) healthy on port `8080`, confirmed 12 seeded puzzles in PostgreSQL, and passed all 5 Association Solitaire engine unit tests via Vitest.
- **2026-12-06 (UI Polish):** Expanded Association Solitaire playing area to full container width (`1560px`), moved Puzzle Packs & Progress below the board, removed category title truncation in Foundation slots, and aligned stacked card labels to the top exposed strip so stacked words remain fully readable.
- **2026-12-06 (Roadmap):** Added planned future milestones M5–M9 (bigger Association Solitaire puzzles, Workouts & Calorie Tracking, Planned Projects + Kanban, General Notes, and Simple Todo List).
- **2026-12-06 (M5):** Added `mega` difficulty tier, updated DB constraint migration, added 6 larger Association Solitaire puzzles (6–10 categories, 5–6 words per category, up to 70 cards across 7 tableau columns and 5 foundation slots), updated engine dealing/UI filters, and added unit tests.
- **2026-12-07 (M6):** Built **Fitness & Meals** page, PostgreSQL schema (`fitness_goals`, `meals`, `meal_logs`, `workout_logs`, `workout_exercises`), 30 seeded Austrian starter meals in metric units, full P/C/F macro tracking, interactive monthly calendar, workout exercise drill-down (sets, reps, kg), and budget toggle in settings.
- **2026-12-07 (M10):** Implemented built-in `scrypt` password authentication with signed `HttpOnly` sessions and login rate limiting, switched Compose project isolation (`name: myhub`) and default port to `8081`, added Cloudflare Tunnel proxy headers + `DEPLOYMENT.md` for `me.feurstein.app`, and verified unauthenticated `401` protection + login flow.
- **2026-12-07 (M6 Enhancement):** Added built-in exercise catalog & smart per-exercise calorie estimation (sets × reps × weight kg + body weight), auto-summing into total workout calories (with manual override), per-exercise `calories_burned` & `body_weight_kg` DB columns, and deduplicated Past Workouts reuse with 1-click **Quick Log** and **Load & Edit**.
- **2026-12-07 (M7):** Built **Projects** page with PostgreSQL schema (`projects`, `project_tasks`, `project_subtasks`), protected `/api/projects/*` CRUD endpoints, 5-column drag-and-drop Kanban board (`Backlog`, `To Do`, `In Progress`, `Review`, `Done`), List view, task detail modal with live subtask checklists, Home summary integration, and Vitest unit tests.
- **2026-12-07 (M8 & M9):** Built **Notes** (split-pane markdown studio with categories, tags, pinning, archiving, live preview, and debounced auto-save) and **Todo** (fast quick-add checklist with priorities, due dates, Today/Overdue filters, inline editing, and Clear Completed), both backed by PostgreSQL (`notes`, `todos`) and protected by M10 auth.
- **2026-12-07 (M11):** Built **Quick Drop** (PC ↔ Phone clipboard & file share) with AES-256-GCM encryption at rest for both text snippets and files, isolated Docker volume (`drops_data:/data/drops`) with UUID filenames outside Nginx, sandboxed `Content-Disposition: attachment` downloads (`CSP: default-src 'none'; sandbox`), 50 MB per-file & 500 MB total quota, TTL auto-expiry cleanup scheduler, masked secrets, and Burn After Reading.
- **2026-12-08 (Roadmap):** Added **M12: Video Vault (Instagram Reel Archive)** using local `yt-dlp` + `ffmpeg` archival to PostgreSQL + Docker media volume.
- **2026-12-08 (M12):** Built **Video Vault** with `yt-dlp` + `ffmpeg` inside `myhub-api`, isolated `media_data:/data/media` volume, support for Instagram Reels, YouTube Shorts, TikTok, and manual MP4 uploads, HTTP `Range` (`206`) streaming, loop & playback-speed player, personal notes, configurable storage quota (default 5 GB), and optional AES-256-GCM encrypted `cookies.txt` settings.
