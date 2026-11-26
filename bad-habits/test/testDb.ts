import path from 'node:path';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import type { Db } from '@/data/repository';
import * as schema from '@/data/schema';

/** In-memory database with the same migrations the app applies on device. */
export function createTestDb(): Db {
  const sqlite = new Database(':memory:');
  sqlite.pragma('foreign_keys = ON');
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: path.join(__dirname, '../drizzle') });
  return db;
}

/**
 * A test database whose `transaction` behaves like expo-sqlite's: it issues a raw BEGIN, so
 * opening one while another is open throws instead of nesting through a savepoint.
 * `calls()` counts how many top-level transactions were started.
 */
export function createExpoLikeTestDb(): { db: Db; calls(): number } {
  const inner = createTestDb();
  let open = false;
  let count = 0;
  const transaction: Db['transaction'] = (fn, config) => {
    if (open) throw new Error('cannot start a transaction within a transaction');
    open = true;
    count += 1;
    try {
      return inner.transaction(fn, config);
    } finally {
      open = false;
    }
  };
  const db = new Proxy(inner, {
    get: (target, prop, receiver) =>
      prop === 'transaction' ? transaction : Reflect.get(target, prop, receiver),
  });
  return { db, calls: () => count };
}
