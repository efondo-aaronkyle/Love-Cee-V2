import "server-only";
import { NextResponse } from "next/server";
import type { ZodType } from "zod";

export type FieldErrors = Record<string, string[]>;

export interface ApiSuccessEnvelope<T> {
  ok: true;
  data: T;
}

export interface ApiErrorEnvelope {
  ok: false;
  error: {
    code: string;
    message: string;
    fieldErrors?: FieldErrors;
  };
}

export class AppError extends Error {
  readonly code: string;
  readonly statusCode: number;
  readonly fieldErrors?: FieldErrors;

  constructor(
    message: string,
    code: string,
    statusCode: number,
    fieldErrors?: FieldErrors,
  ) {
    super(message);
    this.name = new.target.name;
    this.code = code;
    this.statusCode = statusCode;
    this.fieldErrors = fieldErrors;
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "Authentication required") {
    super(message, "UNAUTHORIZED", 401);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "You do not have permission to perform this action") {
    super(message, "FORBIDDEN", 403);
  }
}

export class ValidationError extends AppError {
  constructor(message = "Invalid request input", fieldErrors?: FieldErrors) {
    super(message, "VALIDATION_ERROR", 422, fieldErrors);
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Resource not found") {
    super(message, "NOT_FOUND", 404);
  }
}

export class ConflictError extends AppError {
  constructor(message = "Resource conflict") {
    super(message, "CONFLICT", 409);
  }
}

export class InsufficientStockError extends AppError {
  constructor(message: string) {
    super(message, "INSUFFICIENT_STOCK", 409);
  }
}

export class TooManyRequestsError extends AppError {
  constructor(message = "Too many attempts. Please try again later.") {
    super(message, "TOO_MANY_REQUESTS", 429);
  }
}

export function okResponse<T>(
  data: T,
  status = 200,
): NextResponse<ApiSuccessEnvelope<T>> {
  return NextResponse.json({ ok: true, data }, { status });
}

export function parseOrThrow<T>(
  schema: ZodType<T>,
  input: unknown,
  message = "Please check the submitted fields",
): T {
  const parsed = schema.safeParse(input);
  if (parsed.success) {
    return parsed.data;
  }

  const fieldErrors: FieldErrors = {};
  for (const issue of parsed.error.issues) {
    const key = issue.path.length > 0 ? issue.path.join(".") : "form";
    fieldErrors[key] = [...(fieldErrors[key] ?? []), issue.message];
  }

  throw new ValidationError(message, fieldErrors);
}

export function parsePositiveIntId(rawId: string, label = "ID"): number {
  const parsed = Number(rawId);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    throw new ValidationError(`Invalid ${label}`);
  }
  return parsed;
}

export function toErrorResponse(error: unknown): NextResponse<ApiErrorEnvelope> {
  // Never swallow Next.js internal prerender/control-flow signals.
  if (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    typeof (error as { digest?: unknown }).digest === "string"
  ) {
    const digest = (error as { digest: string }).digest;
    if (
      digest === "HANGING_PROMISE_REJECTION" ||
      digest.startsWith("NEXT_")
    ) {
      throw error;
    }
  }

  if (error instanceof AppError) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: error.code,
          message: error.message,
          ...(error.fieldErrors ? { fieldErrors: error.fieldErrors } : {}),
        },
      },
      { status: error.statusCode },
    );
  }

  // Never leak raw SQL errors or internal stack traces to clients.
  console.error("[Love Cee API Error]", error);
  return NextResponse.json(
    {
      ok: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "An unexpected error occurred. Please try again.",
      },
    },
    { status: 500 },
  );
}
