import { NextRequest, NextResponse } from 'next/server';

const SESSION_COOKIE = 'foodcode_pos_session';
const AUTH_TOKEN_PATHS = new Set([
  'auth/login',
  'auth/select-business',
  'auth/switch-business',
  'auth/change-password',
]);

type RouteParams = { params: Promise<{ path: string[] }> };
type JsonObject = Record<string, unknown>;

function isJsonObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasSameOrigin(request: NextRequest) {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

async function proxy(request: NextRequest, { params }: RouteParams) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json({ message: 'Cross-origin requests are not allowed.' }, { status: 403 });
  }

  const { path } = await params;
  const apiOrigin = process.env.API_URL || 'http://localhost:3000';
  const target = new URL(`/api/${path.map(encodeURIComponent).join('/')}${request.nextUrl.search}`, apiOrigin);
  const pathName = path.join('/');
  const headers = new Headers();
  const contentType = request.headers.get('content-type');
  const accept = request.headers.get('accept');
  if (contentType) headers.set('content-type', contentType);
  if (accept) headers.set('accept', accept);
  const sessionToken = request.cookies.get(SESSION_COOKIE)?.value;
  if (sessionToken) headers.set('authorization', `Bearer ${sessionToken}`);

  let upstream: Response;
  try {
    upstream = await fetch(target, {
      method: request.method,
      headers,
      body: request.method === 'GET' || request.method === 'HEAD' ? undefined : await request.arrayBuffer(),
      cache: 'no-store',
      redirect: 'manual',
    });
  } catch {
    const response = NextResponse.json({ message: 'The POS service is unavailable. Check that the API is running.' }, { status: 503 });
    if (pathName === 'auth/logout') response.cookies.delete(SESSION_COOKIE);
    return response;
  }

  const isJson = upstream.headers.get('content-type')?.includes('application/json') ?? false;
  const shouldClearSession = pathName === 'auth/logout';
  if (isJson && AUTH_TOKEN_PATHS.has(pathName)) {
    const payload: unknown = await upstream.json().catch(() => null);
    const response = NextResponse.json(payload, { status: upstream.status });
    const nextPayload = isJsonObject(payload) ? { ...payload } : null;
    const accessToken = nextPayload?.accessToken;
    if (upstream.ok && typeof accessToken === 'string' && AUTH_TOKEN_PATHS.has(pathName)) {
      if (nextPayload) delete nextPayload.accessToken;
      response.cookies.set(SESSION_COOKIE, accessToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        priority: 'high',
      });
    }
    return response;
  }

  if (shouldClearSession) {
    const response = new NextResponse(upstream.body, { status: upstream.status });
    response.cookies.delete(SESSION_COOKIE);
    return response;
  }

  const responseHeaders = new Headers();
  for (const name of ['content-type', 'content-disposition', 'cache-control']) {
    const value = upstream.headers.get(name);
    if (value) responseHeaders.set(name, value);
  }
  return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
