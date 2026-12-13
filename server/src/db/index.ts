import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';

import { env } from '../env';
import * as schema from './schema';

/**
 * Postgres on Supabase, through its session pooler (Supavisor):
 * - max_pipeline 1: postgres.js normally sends several queries down one connection before the first answer; through
 *   Supavisor most of those answers never arrive and the queries hang. One query at a time per connection.
 * - max / idle_timeout: the pooler shares a small pool (~15) between all clients; keep few and let idle ones go, so
 *   scripts and migrations can still connect.
 */
export const sql = postgres(env.DATABASE_URL, { max: 5, max_pipeline: 1, idle_timeout: 30, connect_timeout: 15 });
export const db = drizzle(sql, { schema });
