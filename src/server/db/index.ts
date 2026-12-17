import "server-only";
import { drizzle, type MySql2Database } from "drizzle-orm/mysql2";
import mysql, { type Pool } from "mysql2/promise";
import { getServerEnv } from "@/lib/env";
import * as schema from "./schema";

export type Database = MySql2Database<typeof schema>;

declare global {
  var __loveCeeMysqlPool: Pool | undefined;
}

function getPool(): Pool {
  if (globalThis.__loveCeeMysqlPool) {
    return globalThis.__loveCeeMysqlPool;
  }

  const { DATABASE_URL } = getServerEnv();
  const pool = mysql.createPool({
    uri: DATABASE_URL,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    timezone: "Z",
    decimalNumbers: true,
  });

  if (process.env.NODE_ENV !== "production") {
    globalThis.__loveCeeMysqlPool = pool;
  }

  return pool;
}

export function getDb(): Database {
  return drizzle(getPool(), { schema, mode: "default" });
}

export async function pingDatabase(): Promise<boolean> {
  const pool = getPool();
  await pool.query("SELECT 1");
  return true;
}
