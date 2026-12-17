import { NextResponse } from "next/server";
import { pingDatabase } from "@/server/db";

export async function GET() {
  const timestamp = new Date().toISOString();

  try {
    await pingDatabase();
    return NextResponse.json(
      {
        ok: true,
        data: {
          status: "healthy",
          database: "connected",
          timestamp,
        },
      },
      { status: 200 },
    );
  } catch {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "DATABASE_UNAVAILABLE",
          message: "Database healthcheck failed",
        },
      },
      { status: 503 },
    );
  }
}
