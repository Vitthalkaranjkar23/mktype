const RAW_API_URL = import.meta.env.VITE_API_URL?.trim() || "/api";
export const API_BASE_URL = RAW_API_URL.replace(/\/+$/, "");

export class ApiError extends Error {
  status: number;
  code?: string;
  details?: unknown;

  constructor(message: string, status: number, code?: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let refreshPromise: Promise<boolean> | null = null;

async function tryRefreshSession(): Promise<boolean> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "KeyFlow",
        },
      });
      return res.ok;
    } catch {
      return false;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

export interface ApiRequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  skipAuthRefresh?: boolean;
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const { body, headers, skipAuthRefresh = false, method = "GET", ...rest } = options;
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = `${API_BASE_URL}${normalizedPath}`;

  const reqHeaders = new Headers(headers);
  reqHeaders.set("X-Requested-With", "KeyFlow");
  if (body !== undefined && !reqHeaders.has("Content-Type")) {
    reqHeaders.set("Content-Type", "application/json");
  }

  const doFetch = () =>
    fetch(url, {
      ...rest,
      method,
      credentials: "include",
      headers: reqHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

  let res = await doFetch();

  // Attempt single silent token refresh on 401 for non-auth endpoints
  const isAuthEndpoint =
    normalizedPath.startsWith("/auth/login") ||
    normalizedPath.startsWith("/auth/register") ||
    normalizedPath.startsWith("/auth/google") ||
    normalizedPath.startsWith("/auth/refresh") ||
    normalizedPath.startsWith("/auth/logout");

  if (res.status === 401 && !skipAuthRefresh && !isAuthEndpoint) {
    const refreshed = await tryRefreshSession();
    if (refreshed) {
      res = await doFetch();
    }
  }

  if (res.status === 204) {
    return undefined as T;
  }

  let data: unknown = null;
  const contentType = res.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    data = await res.json();
  } else {
    const text = await res.text();
    data = text ? { message: text } : null;
  }

  if (!res.ok) {
    const errObj = (data ?? {}) as { error?: string; message?: string; code?: string; details?: unknown };
    const message =
      errObj.error || errObj.message || `Request failed with status ${res.status}`;
    throw new ApiError(message, res.status, errObj.code, errObj.details);
  }

  return data as T;
}
