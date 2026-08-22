import Link from "next/link";
import Logo, { LogoMark } from "@/components/Logo";
import { getSessionUser } from "@/lib/auth/session";
import { isPlatformAdminEmail } from "@/lib/env";
import { isInChurchViewerApp } from "@/lib/in-app";
import SignOutButton from "@/components/auth/SignOutButton";

export default async function MarketingLayout({ children }: LayoutProps<"/">) {
  const user = await getSessionUser();
  const isAdmin = isPlatformAdminEmail(user?.email);
  // Inside the church's own app, starting a new church is not on the menu.
  const inApp = await isInChurchViewerApp();

  return (
    <>
      <header className="border-b border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-4 sm:px-6">
          <Link href="/" aria-label="ChurchViewer home">
            <Logo />
          </Link>
          <nav className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-medium">
            {user ? (
              <>
                <span className="hidden text-stone-500 sm:inline">{user.email}</span>
                {isAdmin ? (
                  <Link
                    href="/admin"
                    className="hover:text-amber-700 dark:hover:text-amber-500"
                  >
                    Platform
                  </Link>
                ) : null}
                <Link href="/register" className="hover:text-amber-700 dark:hover:text-amber-500">
                  Your churches
                </Link>
                <SignOutButton />
              </>
            ) : (
              <>
                <Link href="/login" className="hover:text-amber-700 dark:hover:text-amber-500">
                  Log in
                </Link>
                {inApp ? null : (
                  <Link
                    href="/register"
                    className="rounded-lg bg-amber-700 px-4 py-2 text-white hover:bg-amber-800"
                  >
                    Register your church
                  </Link>
                )}
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-12">{children}</main>

      <footer className="border-t border-stone-200 py-6 dark:border-stone-800">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-6 text-sm text-stone-500">
          <LogoMark className="h-5 w-5" />
          <span>ChurchViewer &middot; free for churches to use.</span>
          <Link
            href="/support"
            className="font-medium text-amber-700 hover:underline dark:text-amber-500"
          >
            What it costs to run
          </Link>
        </div>
      </footer>
    </>
  );
}
