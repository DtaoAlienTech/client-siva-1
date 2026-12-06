import { api, ApiError } from "./client-api";
import { withBase } from "@/lib/base";

/** Admin API call. A 401 (session expired / not logged in) sends the browser to the admin login. */
export async function adminApi<T>(path: string, init: RequestInit = {}): Promise<T> {
  try {
    return await api<T>(`/admin${path}`, init);
  } catch (e) {
    if (e instanceof ApiError && e.status === 401 && !path.startsWith("/login") && typeof window !== "undefined"
        && !window.location.pathname.startsWith(withBase("/admin/login"))) {
      window.location.href = withBase("/admin/login");
    }
    throw e;
  }
}

export const json = (method: string, body: unknown): RequestInit => ({ method, body: JSON.stringify(body) });

export async function uploadImage(file: File): Promise<string> {
  const fd = new FormData();
  fd.append("file", file);
  const res = await fetch(withBase("/api/admin/uploads"), { method: "POST", body: fd, credentials: "same-origin" });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = typeof body?.detail === "string" ? body.detail
      : res.status === 413 ? "Image must be 5 MB or smaller" : res.status === 401 ? "Please log in again" : "Upload failed";
    throw new ApiError(msg, res.status);
  }
  return body.url as string;
}

export const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true });
