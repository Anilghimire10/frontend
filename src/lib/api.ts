export const API_ROOT = '/api';

type JsonObject = Record<string, unknown>;

function isJsonObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  const response = await fetch(`${API_ROOT}${path}`, {
    ...options,
    headers,
    credentials: 'same-origin',
    cache: 'no-store',
  });
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const apiMessage = isJsonObject(body) ? body.message : undefined;
    const message = typeof apiMessage === 'string'
      ? apiMessage
      : Array.isArray(apiMessage)
        ? apiMessage.filter((item): item is string => typeof item === 'string').join(', ')
        : 'The request could not be completed.';
    throw new Error(message);
  }
  return body as T;
}

export const post = <T>(path: string, value?: unknown) =>
  request<T>(path, { method: 'POST', body: JSON.stringify(value ?? {}) });

export const patch = <T>(path: string, value?: unknown) =>
  request<T>(path, { method: 'PATCH', body: JSON.stringify(value ?? {}) });

export function query(values: Record<string, string | number | boolean | undefined>) {
  const params = new URLSearchParams();
  Object.entries(values).forEach(([key, value]) => {
    if (value !== undefined && value !== '') params.set(key, String(value));
  });
  const result = params.toString();
  return result ? `?${result}` : '';
}

export function getMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong.';
}
