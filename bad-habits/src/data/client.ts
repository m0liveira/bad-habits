import { drizzle } from 'drizzle-orm/expo-sqlite';
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { openDatabaseSync } from 'expo-sqlite';
import migrations from '../../drizzle/migrations';
import type { Db } from './repository';
import * as schema from './schema';

const sqlite = openDatabaseSync('bad-habits.db', { enableChangeListener: false });
sqlite.execSync('PRAGMA foreign_keys = ON;');

const expoDb = drizzle(sqlite, { schema });

export const db: Db = expoDb;

export function useDbMigrations(): { success: boolean; error?: Error } {
  return useMigrations(expoDb, migrations);
}
