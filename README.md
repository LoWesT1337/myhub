# My Hub

A personal, modular dark-mode web application hub hosted via Docker Compose.

## Architecture

- **Frontend (`web/`):** React + Vite + TypeScript SPA served by Nginx on port `8080`
- **Backend (`server/`):** Node.js + Express + TypeScript REST API on internal port `4000`
- **Database (`db`):** PostgreSQL 16 with persistent Docker volume (`pgdata`)

## Navigation & Use Cases

1. **Home** — Personal hub landing page with active apps, quick stats, and upcoming use-case slots.
2. **Association Solitaire** — Word-category solitaire puzzle game inspired by *Solitaire Associations: Words*, featuring curated Easy/Medium/Hard puzzle packs, Classic Move-Limit & Relaxed modes, Undo, Hints, and PostgreSQL run/stats persistence.

## Running Locally with Docker

```bash
docker compose up --build -d
```

Then open [http://localhost:8080](http://localhost:8080).

To stop:

```bash
docker compose down
```

## Project Status

See [STATUS.md](./STATUS.md) for current milestone progress and changelog.
