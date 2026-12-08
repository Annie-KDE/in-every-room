import { env } from "cloudflare:workers";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

const COOKIE_NAME = "__Host-ier_session";
const SESSION_LIFETIME_SECONDS = 60 * 60 * 24 * 30;
const MAX_CLOCK_SKEW_SECONDS = 5 * 60;
const EXAMPLE_VALUE_PREFIX = "CHANGE_ME_";
const textEncoder = new TextEncoder();

type LibrarySecrets = {
  LIBRARY_PASSWORD?: unknown;
  SESSION_SECRET?: unknown;
};

export class LibraryAuthConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LibraryAuthConfigurationError";
  }
}

function secrets(): { password: string; sessionSecret: string } {
  const workerEnv = env as unknown as LibrarySecrets;
  const password = workerEnv.LIBRARY_PASSWORD;
  const sessionSecret = workerEnv.SESSION_SECRET;

  if (
    typeof password !== "string" ||
    password.length < 12 ||
    password.startsWith(EXAMPLE_VALUE_PREFIX)
  ) {
    throw new LibraryAuthConfigurationError(
      "LIBRARY_PASSWORD must be a non-example value of at least 12 characters.",
    );
  }

  if (
    typeof sessionSecret !== "string" ||
    sessionSecret.length < 32 ||
    sessionSecret.startsWith(EXAMPLE_VALUE_PREFIX)
  ) {
    throw new LibraryAuthConfigurationError(
      "SESSION_SECRET must be a non-example value of at least 32 characters.",
    );
  }

  return { password, sessionSecret };
}

async function digest(value: string): Promise<Uint8Array> {
  const result = await crypto.subtle.digest("SHA-256", textEncoder.encode(value));
  return new Uint8Array(result);
}

function constantTimeEqual(left: Uint8Array, right: Uint8Array): boolean {
  if (left.byteLength !== right.byteLength) return false;

  let difference = 0;
  for (let index = 0; index < left.byteLength; index += 1) {
    difference |= left[index] ^ right[index];
  }
  return difference === 0;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/u, "");
}

async function sign(payload: string, sessionSecret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    textEncoder.encode(sessionSecret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    textEncoder.encode(payload),
  );
  return toBase64Url(new Uint8Array(signature));
}

export async function passwordMatches(candidate: string): Promise<boolean> {
  if (candidate.length > 1024) return false;
  const { password } = secrets();
  const [candidateDigest, passwordDigest] = await Promise.all([
    digest(candidate),
    digest(password),
  ]);
  return constantTimeEqual(candidateDigest, passwordDigest);
}

export async function createSessionToken(now = Date.now()): Promise<string> {
  const { sessionSecret } = secrets();
  const expiresAt = Math.floor(now / 1000) + SESSION_LIFETIME_SECONDS;
  const payload = `v1.${expiresAt}`;
  return `${payload}.${await sign(payload, sessionSecret)}`;
}

export async function verifySessionToken(
  token: string | undefined,
  now = Date.now(),
): Promise<boolean> {
  if (!token || token.length > 256) return false;

  const match = /^v1\.(\d{10})\.([A-Za-z0-9_-]{43})$/u.exec(token);
  if (!match) return false;

  const expiresAt = Number(match[1]);
  const currentTime = Math.floor(now / 1000);
  if (
    !Number.isSafeInteger(expiresAt) ||
    expiresAt <= currentTime ||
    expiresAt > currentTime + SESSION_LIFETIME_SECONDS + MAX_CLOCK_SKEW_SECONDS
  ) {
    return false;
  }

  const { sessionSecret } = secrets();
  const expected = await sign(`v1.${expiresAt}`, sessionSecret);
  return constantTimeEqual(
    textEncoder.encode(match[2]),
    textEncoder.encode(expected),
  );
}

export async function hasLibrarySession(): Promise<boolean> {
  const cookieStore = await cookies();
  return verifySessionToken(cookieStore.get(COOKIE_NAME)?.value);
}

export async function requireLibrarySession(returnTo = "/"): Promise<void> {
  if (await hasLibrarySession()) return;
  redirect(loginPath(returnTo));
}

export function safeReturnPath(value: unknown): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//")) {
    return "/";
  }

  let parsed: URL;
  try {
    parsed = new URL(value, "https://library.invalid");
  } catch {
    return "/";
  }

  if (parsed.origin !== "https://library.invalid" || parsed.pathname === "/login") {
    return "/";
  }
  return `${parsed.pathname}${parsed.search}${parsed.hash}`;
}

export function loginPath(returnTo = "/"): string {
  return `/login?returnTo=${encodeURIComponent(safeReturnPath(returnTo))}`;
}

export function sessionCookie(value: string): string {
  return [
    `${COOKIE_NAME}=${value}`,
    "Path=/",
    "HttpOnly",
    "Secure",
    "SameSite=Strict",
    `Max-Age=${SESSION_LIFETIME_SECONDS}`,
  ].join("; ");
}

export function expiredSessionCookie(): string {
  return [
    `${COOKIE_NAME}=`,
    "Path=/",
    "HttpOnly",
    "Secure",
    "SameSite=Strict",
    "Max-Age=0",
  ].join("; ");
}

export function isSameOriginRequest(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;

  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}
