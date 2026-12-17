export type ApiFieldErrors = Record<string, string[]>;

export class ApiClientError extends Error {
  readonly code: string;
  readonly status: number;
  readonly fieldErrors?: ApiFieldErrors;

  constructor(
    message: string,
    code: string,
    status: number,
    fieldErrors?: ApiFieldErrors,
  ) {
    super(message);
    this.name = "ApiClientError";
    this.code = code;
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

type ApiEnvelope<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      error: {
        code: string;
        message: string;
        fieldErrors?: ApiFieldErrors;
      };
    };

export async function apiFetch<T>(
  url: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(url, {
    ...init,
    headers,
    credentials: "include",
  });

  const payload = (await response.json().catch(() => null)) as
    | ApiEnvelope<T>
    | null;

  if (!response.ok || !payload || !payload.ok) {
    const error = payload && !payload.ok ? payload.error : null;
    throw new ApiClientError(
      error?.message ?? "Request failed. Please try again.",
      error?.code ?? "REQUEST_FAILED",
      response.status,
      error?.fieldErrors,
    );
  }

  return payload.data;
}
