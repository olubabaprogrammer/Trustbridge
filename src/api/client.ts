export type ApiFieldError = {
  code: string;
  message: string;
};

export type ApiFieldErrors = Record<string, ApiFieldError>;

type ApiErrorOptions = {
  code?: string;
  fieldErrors?: ApiFieldErrors;
};

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly fieldErrors?: ApiFieldErrors;

  constructor(
    status: number,
    message: string,
    options: ApiErrorOptions = {},
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = options.code;
    this.fieldErrors = options.fieldErrors;
  }
}

function isFieldError(value: unknown): value is ApiFieldError {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }

  const error = value as Partial<ApiFieldError>;

  return typeof error.code === "string" && typeof error.message === "string";
}

function isFieldErrors(value: unknown): value is ApiFieldErrors {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }

  return Object.values(value).every(isFieldError);
}

async function errorDetails(response: Response): Promise<{
  message: string;
  code?: string;
  fieldErrors?: ApiFieldErrors;
}> {
  try {
    const body = (await response.json()) as {
      error?: unknown;
      code?: unknown;
      fieldErrors?: unknown;
    };

    return {
      message:
        typeof body.error === "string"
          ? body.error
          : `Request failed with status ${response.status}`,
      code: typeof body.code === "string" ? body.code : undefined,
      fieldErrors: isFieldErrors(body.fieldErrors)
        ? body.fieldErrors
        : undefined,
    };
  } catch {
    return { message: `Request failed with status ${response.status}` };
  }
}

async function requestJson<T>(path: string, init: RequestInit): Promise<T> {
  const response = await fetch(path, init);

  if (!response.ok) {
    const details = await errorDetails(response);

    throw new ApiError(response.status, details.message, details);
  }

  return (await response.json()) as T;
}

export async function fetchJson<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  return requestJson<T>(path, { cache: "no-store", ...init });
}

export async function postJson<T>(path: string, body?: unknown): Promise<T> {
  return requestJson<T>(path, {
    method: "POST",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

export async function patchJson<T>(path: string, body: unknown): Promise<T> {
  return requestJson<T>(path, {
    method: "PATCH",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}
