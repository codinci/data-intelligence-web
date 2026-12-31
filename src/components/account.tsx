import { SignIn } from "@/components/sign-in";
import { session } from "@/lib/session";

/** Who is signed in, at the top of every page. */
export async function Account() {
  const found = await session();
  return (
    <div className="account">
      {found === "visitor" ? (
        <SignIn>Sign in</SignIn>
      ) : (
        <>
          {typeof found !== "string" && <span>{found.name}</span>}
          <SignOut />
        </>
      )}
    </div>
  );
}

/** What this person sees that others may not. Nothing for a visitor. */
export async function Scope() {
  const found = await session();
  return typeof found === "string" ? null : (
    <p className="intro">
      {found.restricted === "all"
        ? "You see public documents and all restricted ones."
        : "You see public documents and your own restricted ones."}
    </p>
  );
}

export function SignOut() {
  return (
    <form action="/sign-out" method="post">
      <button type="submit" className="link">
        Sign out
      </button>
    </form>
  );
}
