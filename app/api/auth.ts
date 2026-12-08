import {
  hasLibrarySession,
  LibraryAuthConfigurationError,
} from "@/app/library-auth";

export async function requireApiUser(): Promise<Response | null> {
  try {
    return (await hasLibrarySession())
      ? null
      : Response.json(
          { error: "Unlock this private library to continue." },
          { status: 401, headers: { "cache-control": "no-store" } },
        );
  } catch (error) {
    if (error instanceof LibraryAuthConfigurationError) {
      console.error(error.message);
      return Response.json(
        { error: "Library access has not been configured yet." },
        { status: 503, headers: { "cache-control": "no-store" } },
      );
    }
    throw error;
  }
}
