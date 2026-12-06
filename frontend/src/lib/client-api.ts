import { withBase } from "./base";

// Browser → nginx → FastAPI (same origin, cookies included)

export class ApiError extends Error {
  constructor(message: string, public status: number, public fields: Record<string, string> = {}) {
    super(message);
  }
}

type PydanticErr = { loc: (string | number)[]; msg: string };

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(withBase(`/api${path}`), {
    ...init,
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", ...(init.headers ?? {}) },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = body?.detail;
    if (Array.isArray(detail)) {
      const fields: Record<string, string> = {};
      for (const e of detail as PydanticErr[]) {
        const key = e.loc.filter((p) => p !== "body").join(".");
        fields[key] = e.msg.replace(/^Value error, /, "");
      }
      throw new ApiError("Please check the highlighted fields.", res.status, fields);
    }
    const msg = typeof detail === "string" ? detail
      : res.status === 429 ? "Too many requests. Please wait a moment and try again."
      : "Something went wrong. Please try again.";
    throw new ApiError(msg, res.status);
  }
  return body as T;
}
