import { describe, expect, it } from "vitest";
import {
  prepareDrizzleKitUrl,
  prepareMysqlConnectionParams,
  shouldEnableMysqlTls,
} from "../db-connection";

describe("db-connection", () => {
  it("keeps local Docker MySQL connections without TLS by default", () => {
    const localUrl =
      "mysql://lovecee:pass@localhost:3307/love_cee_v2?allowPublicKeyRetrieval=true";

    expect(shouldEnableMysqlTls(localUrl)).toBe(false);
    expect(prepareMysqlConnectionParams(localUrl)).toEqual({
      uri: localUrl,
    });
    expect(prepareDrizzleKitUrl(localUrl)).toBe(localUrl);
  });

  it("enables TLS 1.2+ automatically for TiDB Cloud URLs", () => {
    const tidbUrl =
      "mysql://user:secret@gateway01.ap-southeast-1.prod.aws.tidbcloud.com:4000/love_cee_v2";

    expect(shouldEnableMysqlTls(tidbUrl)).toBe(true);
    expect(prepareMysqlConnectionParams(tidbUrl)).toEqual({
      uri: tidbUrl,
      ssl: { minVersion: "TLSv1.2", rejectUnauthorized: true },
    });

    const drizzleUrl = prepareDrizzleKitUrl(tidbUrl);
    expect(drizzleUrl).toContain("ssl=");
    expect(decodeURIComponent(drizzleUrl)).toContain(
      '"rejectUnauthorized":true',
    );
  });

  it("respects explicit DATABASE_SSL overrides and strips ssl-mode", () => {
    const customUrl = "mysql://user:secret@db.example.com:3306/app?ssl-mode=REQUIRED";

    expect(shouldEnableMysqlTls(customUrl)).toBe(true);
    const prepared = prepareMysqlConnectionParams(customUrl);
    expect(prepared.uri).toBe("mysql://user:secret@db.example.com:3306/app");
    expect(prepared.ssl).toEqual({
      minVersion: "TLSv1.2",
      rejectUnauthorized: true,
    });

    expect(shouldEnableMysqlTls(customUrl, "false")).toBe(false);
  });
});
