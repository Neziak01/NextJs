import { Pool } from "pg";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import * as schema from "./schema";

let _db: NodePgDatabase<typeof schema> | null = null;

/** Connexion paresseuse : le build passe sans DATABASE_URL. Marche avec Neon et Postgres local. */
export function db() {
  if (!_db) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL manquant");
    const local = /localhost|127\.0\.0\.1/.test(url);
    _db = drizzle(
      new Pool({ connectionString: url, max: 3, ssl: local ? false : { rejectUnauthorized: true } }),
      { schema },
    );
  }
  return _db;
}

export * from "./schema";
