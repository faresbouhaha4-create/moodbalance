import Constants from 'expo-constants';

import type { TokenPair } from './types';

export const API_URL: string =
  process.env.EXPO_PUBLIC_API_URL ?? (Constants.expoConfig?.extra?.apiUrl as string | undefined) ?? 'http://localhost:8000/api/v1';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public fieldErrors: Record<string, string> = {},
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** Token hooks are injected by the auth store to avoid a circular import. */
export interface TokenProvider {
  getAccess(): string | null;
  getRefresh(): string | null;
  onRefreshed(tokens: TokenPair): Promise<void>;
  onSignedOut(): Promise<void>;
}

let tokens: TokenProvider | null = null;
export function setTokenProvider(p: TokenProvider) {
  tokens = p;
}

const FRIENDLY: Record<number, string> = {
  0: 'Connexion impossible. Vérifie ta connexion internet.',
  401: 'Ta session a expiré. Reconnecte-toi.',
  403: "Tu n'as pas accès à cette ressource.",
  404: 'Élément introuvable.',
  429: 'Trop de tentatives. Réessaie dans une minute.',
  500: 'Un souci est survenu de notre côté. Réessaie un peu plus tard.',
};

export async function parseError(res: Response): Promise<ApiError> {
  let message = FRIENDLY[res.status] ?? FRIENDLY[500];
  const fieldErrors: Record<string, string> = {};
  try {
    const body = await res.json();
    if (typeof body.detail === 'string') {
      message = body.detail;
    } else if (Array.isArray(body.detail)) {
      for (const err of body.detail) {
        const field = Array.isArray(err.loc) ? err.loc[err.loc.length - 1] : 'form';
        const msg = String(err.msg ?? '').replace(/^Value error, /, '');
        fieldErrors[String(field)] = msg;
      }
      message = Object.values(fieldErrors)[0] ?? 'Certaines informations ne sont pas valides.';
    }
  } catch {
    /* non-JSON body */
  }
  return new ApiError(res.status, message, fieldErrors);
}

let refreshing: Promise<boolean> | null = null;

async function refreshTokens(): Promise<boolean> {
  const refresh = tokens?.getRefresh();
  if (!refresh) return false;
  refreshing ??= (async () => {
    try {
      const res = await fetch(`${API_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: refresh }),
      });
      if (!res.ok) return false;
      await tokens?.onRefreshed((await res.json()) as TokenPair);
      return true;
    } catch {
      return false;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined | null>;
  auth?: boolean;
  raw?: boolean;
}

function buildUrl(path: string, query?: RequestOptions['query']): string {
  const qs = Object.entries(query ?? {})
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join('&');
  return `${API_URL}${path}${qs ? `?${qs}` : ''}`;
}

export async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, query, auth = true, raw = false } = opts;
  const doFetch = () => {
    const headers: Record<string, string> = { Accept: raw ? 'application/pdf' : 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const access = tokens?.getAccess();
    if (auth && access) headers.Authorization = `Bearer ${access}`;
    return fetch(buildUrl(path, query), { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  };

  let res: Response;
  try {
    res = await doFetch();
    if (res.status === 401 && auth) {
      if (await refreshTokens()) {
        res = await doFetch();
      } else {
        await tokens?.onSignedOut();
      }
    }
  } catch {
    throw new ApiError(0, FRIENDLY[0]);
  }
  if (!res.ok) throw await parseError(res);
  if (raw) return (await res.arrayBuffer()) as T;
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const api = {
  get: <T>(path: string, query?: RequestOptions['query']) => request<T>(path, { query }),
  post: <T>(path: string, body?: unknown, auth = true) => request<T>(path, { method: 'POST', body, auth }),
  put: <T>(path: string, body?: unknown) => request<T>(path, { method: 'PUT', body }),
  patch: <T>(path: string, body?: unknown) => request<T>(path, { method: 'PATCH', body }),
  delete: <T = void>(path: string, body?: unknown) => request<T>(path, { method: 'DELETE', body }),
};
