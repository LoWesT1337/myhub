import express from 'express';
import cors from 'cors';
import { ensureAuthInitialized, requireAuth } from './auth.js';
import { waitForDatabase } from './db.js';
import { runMigrations } from './migrate.js';
import { seedPuzzles, seedStarterMeals } from './seed.js';
import { authRouter } from './routes/auth.js';
import { healthRouter } from './routes/health.js';
import { solitaireRouter } from './routes/solitaire.js';
import { fitnessRouter } from './routes/fitness.js';
import { projectsRouter } from './routes/projects.js';
import { notesRouter } from './routes/notes.js';
import { todosRouter } from './routes/todos.js';
import { dropRouter, startDropCleanupScheduler } from './routes/drop.js';
import { videosRouter } from './routes/videos.js';
import { initVideoVault } from './videoDownloader.js';

const PORT = Number(process.env.PORT || 4000);

async function bootstrap() {
  await waitForDatabase();
  await runMigrations();
  await ensureAuthInitialized();
  await startDropCleanupScheduler();
  await initVideoVault();
  await seedPuzzles();
  await seedStarterMeals();

  const app = express();
  app.set('trust proxy', 1);
  app.use(cors());
  app.use(express.json());

  app.use('/api', healthRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/solitaire', requireAuth, solitaireRouter);
  app.use('/api/fitness', requireAuth, fitnessRouter);
  app.use('/api/projects', requireAuth, projectsRouter);
  app.use('/api/notes', requireAuth, notesRouter);
  app.use('/api/todos', requireAuth, todosRouter);
  app.use('/api/drop', requireAuth, dropRouter);
  app.use('/api/videos', requireAuth, videosRouter);

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`My Hub API listening on port ${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});
