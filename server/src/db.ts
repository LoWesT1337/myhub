import pg from 'pg';

const { Pool } = pg;

const databaseUrl =
  process.env.DATABASE_URL || 'postgresql://myhub:myhub_secret@localhost:5432/myhub';

export const pool = new Pool({
  connectionString: databaseUrl,
});

export async function waitForDatabase(maxAttempts = 15, delayMs = 1500): Promise<void> {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await pool.query('SELECT 1');
      return;
    } catch (err) {
      if (attempt === maxAttempts) {
        throw err;
      }
      console.log(`Waiting for PostgreSQL (attempt ${attempt}/${maxAttempts})...`);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}
