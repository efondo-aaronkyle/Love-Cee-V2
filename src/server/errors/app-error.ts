import "server-only";
import { NextResponse } from "next/server";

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

export function okResponse<T>(
  data: T,
  status = 200,
): NextResponse<ApiSuccessEnvelope<T>> {
  return NextResponse.json({ ok: true, data }, { status });
}

export function toErrorResponse(error: unknown): NextResponse<ApiErrorEnvelope> {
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
  console.error("[Love.cee API Error]", error);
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
