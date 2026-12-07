import express from 'express';
import cors from 'cors';
import { waitForDatabase } from './db.js';
import { runMigrations } from './migrate.js';
import { seedPuzzles, seedStarterMeals } from './seed.js';
import { healthRouter } from './routes/health.js';
import { solitaireRouter } from './routes/solitaire.js';
import { fitnessRouter } from './routes/fitness.js';

const PORT = Number(process.env.PORT || 4000);

async function bootstrap() {
  await waitForDatabase();
  await runMigrations();
  await seedPuzzles();
  await seedStarterMeals();

  const app = express();
  app.use(cors());
  app.use(express.json());

  app.use('/api', healthRouter);
  app.use('/api/solitaire', solitaireRouter);
  app.use('/api/fitness', fitnessRouter);

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`My Hub API listening on port ${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});
