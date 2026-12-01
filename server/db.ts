import pg from 'pg';
import { databaseUrl } from './config.js';

export type Pool = pg.Pool;

export function createPool(connectionString = databaseUrl()): Pool {
  return new pg.Pool({ connectionString, max: 10 });
}
