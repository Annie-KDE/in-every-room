import {
  createSessionToken,
  LibraryAuthConfigurationError,
  passwordMatches,
  isSameOriginRequest,
  safeReturnPath,
  sessionCookie,
} from "@/app/library-auth";

function redirectResponse(request: Request, location: string, cookie?: string) {
  const headers = new Headers({
    "cache-control": "no-store",
    location: new URL(location, request.url).toString(),
  });
  if (cookie) headers.set("set-cookie", cookie);
  return new Response(null, { status: 303, headers });
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return new Response("Cross-origin request rejected", {
      status: 403,
      headers: { "cache-control": "no-store" },
    });
  }

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(contentLength) && contentLength > 4096) {
    return new Response("Request too large", { status: 413 });
  }

  const form = await request.formData();
  const password = String(form.get("password") ?? "");
  const returnTo = safeReturnPath(form.get("returnTo"));

  try {
    if (!(await passwordMatches(password))) {
      const failedPath = `/login?error=1&returnTo=${encodeURIComponent(returnTo)}`;
      return redirectResponse(request, failedPath);
    }

    const token = await createSessionToken();
    return redirectResponse(request, returnTo, sessionCookie(token));
  } catch (error) {
    if (error instanceof LibraryAuthConfigurationError) {
      console.error(error.message);
      return new Response(
        "Library access has not been configured. Set LIBRARY_PASSWORD and SESSION_SECRET, then deploy again.",
        { status: 503, headers: { "cache-control": "no-store" } },
      );
    }
    throw error;
  }
}
