import { signOutAction } from "@/lib/auth/actions";

export default function SignOutButton() {
  return (
    <form action={signOutAction}>
      <button
        type="submit"
        className="cursor-pointer hover:text-on-wall focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-on-wall-accent"
      >
        Sign out
      </button>
    </form>
  );
}
