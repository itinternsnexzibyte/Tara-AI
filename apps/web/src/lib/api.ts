const API_BASE = import.meta.env.VITE_API_URL || "";

let accessToken: string | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}

export function getAccessToken(): string | null {
  return accessToken;
}

export class ApiClientError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly fields?: Record<string, string>
  ) {
    super(message);
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (accessToken && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: "include",
  });

  if (res.status === 401 && !path.startsWith("/api/auth/refresh") && path !== "/api/auth/login") {
    // Attempt silent refresh once
    const refreshRes = await fetch(`${API_BASE}/api/auth/refresh`, {
      method: "POST",
      credentials: "include",
    });
    if (refreshRes.ok) {
      const data = (await refreshRes.json()) as { accessToken: string };
      accessToken = data.accessToken;
      headers.set("Authorization", `Bearer ${accessToken}`);
      const retry = await fetch(`${API_BASE}${path}`, {
        ...options,
        headers,
        credentials: "include",
      });
      if (retry.ok) return (await retry.json()) as T;
    }
  }

  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    // A proxy or a sleeping server can answer with a web page instead of JSON
    throw new ApiClientError(res.status, "BAD_RESPONSE", "The server is not answering properly. Please try again in a minute.");
  }
  if (!res.ok) {
    throw new ApiClientError(
      res.status,
      data.code || "REQUEST_FAILED",
      data.message || "Request failed",
      data.fields
    );
  }
  return data as T;
}

/** Downloads a protected file (report, data export) with the current session. */
export async function downloadFile(path: string, filename: string): Promise<void> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
    credentials: "include",
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { code?: string; message?: string };
    throw new ApiClientError(res.status, data.code ?? "REQUEST_FAILED", data.message ?? "The download failed.");
  }
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/** Uploaded files are served by the API, which may be on another address than the website. */
export const mediaUrl = (url: string) => (url.startsWith("/") ? `${API_BASE}${url}` : url);

/** An image that only signed-in staff may load, as an address for an <img>. Revoke it when finished. */
export async function privateImage(path: string): Promise<string> {
  const load = () => fetch(`${API_BASE}${path}`, { headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {}, credentials: "include" });
  let res = await load();
  if (res.status === 401) {
    await apiFetch("/api/auth/me"); // renews the session when it can
    res = await load();
  }
  if (!res.ok) throw new Error("This photo could not be loaded.");
  return URL.createObjectURL(await res.blob());
}

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(new Error("The file could not be read."));
    reader.readAsDataURL(file);
  });
}
