import Link from "next/link";
import Logo, { LogoMark } from "@/components/Logo";
import { getSessionUser } from "@/lib/auth/session";
import { isPlatformAdminEmail } from "@/lib/env";
import { isInChurchViewerApp } from "@/lib/in-app";
import SignOutButton from "@/components/auth/SignOutButton";
import { onWallFocusRing } from "@/components/ui/marketing";

export default async function MarketingLayout({ children }: LayoutProps<"/">) {
  const user = await getSessionUser();
  const isAdmin = isPlatformAdminEmail(user?.email);
  // Inside the church's own app, starting a new church is not on the menu.
  const inApp = await isInChurchViewerApp();

  return (
    <>
      <header className="border-b border-wall-edge bg-wall text-on-wall">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-3 px-4 py-4 sm:gap-x-6 sm:px-6">
          <Link href="/" aria-label="ChurchViewer home">
            <Logo />
          </Link>
          <nav className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm font-medium text-on-wall-muted sm:gap-x-5">
            <Link href="/notes" className={`hover:text-on-wall ${onWallFocusRing}`}>
              Sermon notes
            </Link>
            {user ? (
              <>
                <span className="hidden text-on-wall-muted sm:inline">{user.email}</span>
                {isAdmin ? (
                  <Link
                    href="/admin"
                    className={`hover:text-on-wall ${onWallFocusRing}`}
                  >
                    Platform
                  </Link>
                ) : null}
                <Link href="/register" className={`hover:text-on-wall ${onWallFocusRing}`}>
                  Your churches
                </Link>
                <SignOutButton />
              </>
            ) : (
              <>
                <Link href="/login" className={`hover:text-on-wall ${onWallFocusRing}`}>
                  Log in
                </Link>
                {inApp ? null : (
                  <Link
                    href="/register"
                    className={`rounded-lg bg-amber-700 px-3 py-2 text-white hover:bg-amber-800 sm:px-4 ${onWallFocusRing}`}
                  >
                    Register<span className="hidden sm:inline"> your church</span>
                  </Link>
                )}
              </>
            )}
          </nav>
        </div>
      </header>

      <main id="main" className="cv-well flex-1">
        {children}
      </main>

      <footer className="border-t border-wall-edge bg-wall py-8 text-on-wall-muted">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 text-sm sm:px-6">
          <LogoMark className="h-5 w-5" />
          <span>ChurchViewer &middot; free for churches to use.</span>
          <Link
            href="/support"
            className={`font-medium text-on-wall-accent hover:underline ${onWallFocusRing}`}
          >
            What it costs to run
          </Link>
        </div>
      </footer>
    </>
  );
}
