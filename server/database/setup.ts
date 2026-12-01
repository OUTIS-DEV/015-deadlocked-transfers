import { readFile } from 'node:fs/promises';
import type { Pool } from '../db.js';

const schemaFile = new URL('./schema.sql', import.meta.url);
const seedFile = new URL('./seed.sql', import.meta.url);

/** Recreates the challenge_015 schema and loads the deterministic seed. */
export async function setupDatabase(pool: Pool): Promise<void> {
  await pool.query(await readFile(schemaFile, 'utf8'));
  await pool.query(await readFile(seedFile, 'utf8'));
}
