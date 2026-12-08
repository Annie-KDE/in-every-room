import {
  expiredSessionCookie,
  isSameOriginRequest,
} from "@/app/library-auth";

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return new Response("Cross-origin request rejected", {
      status: 403,
      headers: { "cache-control": "no-store" },
    });
  }

  const headers = new Headers({
    "cache-control": "no-store",
    location: new URL("/login", request.url).toString(),
    "set-cookie": expiredSessionCookie(),
  });
  return new Response(null, { status: 303, headers });
}
