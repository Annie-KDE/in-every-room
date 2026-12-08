import { redirect } from "next/navigation";
import { appConfig } from "../app-config";
import { hasLibrarySession, safeReturnPath } from "../library-auth";
import "./login.css";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; returnTo?: string }>;
}) {
  const params = await searchParams;
  const returnTo = safeReturnPath(params.returnTo);

  if (await hasLibrarySession()) redirect(returnTo);

  return (
    <main className="library-login">
      <div className="library-login__shade" aria-hidden="true" />
      <section className="library-login__card" aria-labelledby="login-title">
        <p className="library-login__eyebrow">Stories to keep me near.</p>
        <span className="library-login__moon" aria-hidden="true">☾</span>
        <h1 id="login-title">{appConfig.name}</h1>
        <p className="library-login__copy">
          This room is private. Enter your library password to open the door.
        </p>
        <form action="/api/auth/login" method="post">
          <input type="hidden" name="returnTo" value={returnTo} />
          <label htmlFor="library-password">Library password</label>
          <input
            id="library-password"
            name="password"
            type="password"
            autoComplete="current-password"
            maxLength={1024}
            required
            autoFocus
          />
          {params.error ? (
            <p className="library-login__error" role="alert">
              That key did not open the door. Try once more.
            </p>
          ) : null}
          <button type="submit">Enter my library <span aria-hidden="true">✦</span></button>
        </form>
      </section>
    </main>
  );
}
