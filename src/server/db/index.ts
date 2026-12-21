import "server-only";
import { drizzle, type MySql2Database } from "drizzle-orm/mysql2";
import mysql, { type Pool } from "mysql2/promise";
import { prepareMysqlConnectionParams } from "@/lib/db-connection";
import { getServerEnv } from "@/lib/env";
import * as schema from "./schema";

export type Database = MySql2Database<typeof schema>;

declare global {
  var __loveCeeMysqlPool: Pool | undefined;
  var __loveCeeDb: Database | undefined;
}

function getPool(): Pool {
  if (globalThis.__loveCeeMysqlPool) {
    return globalThis.__loveCeeMysqlPool;
  }

  const { DATABASE_URL } = getServerEnv();
  const { uri, ssl } = prepareMysqlConnectionParams(
    DATABASE_URL,
    process.env.DATABASE_SSL,
  );
  const pool = mysql.createPool({
    uri,
    ...(ssl ? { ssl } : {}),
    waitForConnections: true,
    connectionLimit: process.env.VERCEL ? 5 : 10,
    queueLimit: 0,
    enableKeepAlive: true,
    keepAliveInitialDelay: 10000,
    timezone: "Z",
    decimalNumbers: true,
  });

  // Always cache process-wide so production Turbopack chunks share one MySQL pool.
  globalThis.__loveCeeMysqlPool = pool;
  return pool;
}

export function getDb(): Database {
  if (globalThis.__loveCeeDb) {
    return globalThis.__loveCeeDb;
  }

  const db = drizzle(getPool(), { schema, mode: "default" });
  globalThis.__loveCeeDb = db;
  return db;
}

export async function pingDatabase(): Promise<boolean> {
  const pool = getPool();
  await pool.query("SELECT 1");
  return true;
}
