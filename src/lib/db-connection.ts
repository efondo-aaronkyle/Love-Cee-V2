import type { SslOptions } from "mysql2";

const MANAGED_TLS_HOST_SUFFIXES = [
  ".tidbcloud.com",
  ".aivencloud.com",
  ".psdb.cloud",
] as const;

const DEFAULT_TLS_OPTIONS: SslOptions = {
  minVersion: "TLSv1.2",
  rejectUnauthorized: true,
};

export function shouldEnableMysqlTls(
  databaseUrl: string,
  databaseSslEnv?: string,
): boolean {
  const normalizedEnv = databaseSslEnv?.trim().toLowerCase();
  if (normalizedEnv === "false" || normalizedEnv === "0") {
    return false;
  }
  if (normalizedEnv === "true" || normalizedEnv === "1") {
    return true;
  }

  try {
    const parsed = new URL(databaseUrl);
    const host = parsed.hostname.toLowerCase();
    if (MANAGED_TLS_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix))) {
      return true;
    }

    const sslParam = parsed.searchParams.get("ssl")?.trim().toLowerCase();
    if (sslParam && sslParam !== "false" && sslParam !== "0") {
      return true;
    }

    const sslMode = (
      parsed.searchParams.get("ssl-mode") ?? parsed.searchParams.get("sslmode")
    )
      ?.trim()
      .toLowerCase();
    if (
      sslMode === "required" ||
      sslMode === "require" ||
      sslMode === "verify_ca" ||
      sslMode === "verify_identity"
    ) {
      return true;
    }
  } catch {
    return false;
  }

  return false;
}

export interface PreparedMysqlConnection {
  uri: string;
  ssl?: SslOptions;
}

/**
 * Normalizes a MySQL connection URI for mysql2 so managed cloud databases
 * (such as TiDB Cloud Serverless) connect over TLS 1.2+ automatically while
 * keeping local Docker MySQL connections unchanged.
 */
export function prepareMysqlConnectionParams(
  databaseUrl: string,
  databaseSslEnv?: string,
): PreparedMysqlConnection {
  const tlsEnabled = shouldEnableMysqlTls(databaseUrl, databaseSslEnv);

  try {
    const parsed = new URL(databaseUrl);
    parsed.searchParams.delete("ssl-mode");
    parsed.searchParams.delete("sslmode");

    if (!tlsEnabled) {
      return { uri: parsed.toString() };
    }

    // Remove query-string ssl JSON when passing structured TLS options directly.
    parsed.searchParams.delete("ssl");
    return {
      uri: parsed.toString(),
      ssl: DEFAULT_TLS_OPTIONS,
    };
  } catch {
    return tlsEnabled
      ? { uri: databaseUrl, ssl: DEFAULT_TLS_OPTIONS }
      : { uri: databaseUrl };
  }
}

/**
 * Prepares a connection URL string for drizzle-kit CLI migrations.
 */
export function prepareDrizzleKitUrl(
  databaseUrl: string,
  databaseSslEnv?: string,
): string {
  const tlsEnabled = shouldEnableMysqlTls(databaseUrl, databaseSslEnv);
  if (!tlsEnabled) {
    return databaseUrl;
  }

  try {
    const parsed = new URL(databaseUrl);
    parsed.searchParams.delete("ssl-mode");
    parsed.searchParams.delete("sslmode");
    if (!parsed.searchParams.has("ssl")) {
      parsed.searchParams.set(
        "ssl",
        JSON.stringify({ minVersion: "TLSv1.2", rejectUnauthorized: true }),
      );
    }
    return parsed.toString();
  } catch {
    return databaseUrl;
  }
}
