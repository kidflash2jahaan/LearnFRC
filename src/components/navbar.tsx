"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Logo } from "@/components/logo";
import { Avatar } from "@/components/ui/avatar";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Led } from "@/components/ui/led";
import { Arrow, Caret, CloseIcon, MenuIcon, SearchIcon } from "@/components/ui/icons";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { useSignOut } from "@/components/auth/sign-out-button";
import { createClient } from "@/lib/supabase/client";
import type { Profile } from "@/lib/types";
import { usernameStepHref } from "@/lib/usernames";
import { setViewerOwnerAgent, setViewerSignedIn } from "@/lib/signed-in-viewer";
import { signedInHref } from "@/lib/signed-in-routes";
import { EmailChoicePrompt } from "@/components/settings/email-choice-prompt";

/**
 * Pages the username step never interrupts: the step itself and the rest of
 * /account, the sign-in pages around it, the pages someone may need to read
 * first (privacy, terms) or that act on a link from an email, and the ways to
 * get help or leave without accepting a handle first: contact, and Settings
 * (email choices and account deletion live there, and a rename there clears
 * the step too). /classes/parent is where a parent or guardian answers a live
 * classes email; it needs no account, and on a family computer the browser
 * may be signed in as someone else.
 */
const USERNAME_STEP_EXEMPT = [
  "/account",
  "/auth",
  "/login",
  "/signup",
  "/forgot-password",
  "/privacy",
  "/terms",
  "/unsubscribe",
  "/contact",
  "/settings",
  "/classes/parent",
];

function usernameStepExempt(pathname: string): boolean {
  return USERNAME_STEP_EXEMPT.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

type NavItem = { href: string; label: string; isNew?: boolean };

/** A tab's label once it points at the signed-in version of its page. */
const SIGNED_IN_LABEL: Readonly<Record<string, string>> = { "/teams": "My team" };

const NAV: NavItem[] = [
  { href: "/guides", label: "Guides" },
  { href: "/videos", label: "Videos" },
  { href: "/blog", label: "Articles" },
  { href: "/paths", label: "Paths" },
  { href: "/glossary", label: "Glossary" },
  { href: "/resources", label: "Resources" },
  { href: "/tools", label: "Tools" },
  { href: "/leaderboard", label: "Leaderboard" },
  { href: "/for-teams", label: "For teams" },
];

/**
 * Live classes, second after Guides at every width, only while classes are
 * visible (the layout passes `classesVisible`, classes-design.md section 11).
 * Tagged "new" until CLASSES_NEW_UNTIL; move the date if launch slips, and
 * delete the tag once it's passed.
 */
const CLASSES_ITEM: NavItem = { href: "/classes", label: "Classes", isNew: true };
const CLASSES_NEW_UNTIL = Date.parse("2027-01-15T08:00:00Z");

/**
 * Whether the "new" tag still shows. The server and the hydration pass both
 * say yes (a cached page can't know when it'll be read), and the browser
 * drops the tag right after hydration once the date has passed.
 */
const neverChanges = () => () => {};
const tagStillNew = () => Date.now() < CLASSES_NEW_UNTIL;
const tagOnServer = () => true;

/**
 * The last slot is audience-dependent. Signed OUT, "For teams" is the pitch
 * page, the right thing for a mentor deciding whether this is worth their
 * team's time. Signed IN, that page has already done its job and the useful
 * destination is the member's own team, which otherwise lives only inside the
 * avatar dropdown where nobody thinks to look. 109 of 144 teams have exactly
 * one member, and the invite link that would fix that is on /teams, so the
 * route to it has to be visible, not discoverable-if-you-hunt.
 *
 * Swapping after load is safe and matches what this component already does:
 * `me` starts { authed: false } on both server and first client render, so the
 * server HTML and the hydration pass agree, and the swap happens in the same
 * post-fetch update that draws the avatar.
 */
function navFor(authed: boolean, classesVisible: boolean): NavItem[] {
  const items = classesVisible ? [NAV[0], CLASSES_ITEM, ...NAV.slice(1)] : NAV;
  if (!authed) return items;
  // Where a tab goes comes from the one map the middleware, the logo and the
  // footer read (src/lib/signed-in-routes.ts), so they can't drift. Only the
  // label is the navbar's own.
  return items.map((item) => {
    const href = signedInHref(item.href);
    if (href === item.href) return item;
    return { href, label: SIGNED_IN_LABEL[href] ?? item.label };
  });
}

type Me = {
  authed: boolean;
  profile: Profile | null;
  email?: string | null;
  isAdmin: boolean;
  /** Site owner: can accept applications and change who else has authority. */
  isSuperAdmin: boolean;
  /** Ask about reminder emails: signed in and hasn't answered yet. */
  emailPrompt?: boolean;
  /** Only in the site owner's answer: show his Hermes button. */
  ownerAgent?: boolean;
};

/**
 * The four destinations that live in the header itself. Everything else in
 * NAV goes under "More" on a wide screen and into the full-screen menu on a
 * phone, so no destination the header had is lost.
 */
const PRIMARY = new Set(["/guides", "/paths", "/tools", "/classes"]);

/** Shorter header labels. The footer and the menus keep the long ones. */
const HEADER_LABEL: Readonly<Record<string, string>> = { "/guides": "Learn" };

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(href + "/");
}

/**
 * The header: the wordmark, Learn, Paths, Tools, Classes and More, then
 * Search (the command palette) and Sign in or the account menu. It sits on
 * the ground colour and grows a hairline once the page scrolls (a scroll
 * timeline in globals.css, no JS).
 *
 * Under 1024px the links and the account controls fold into one full-screen
 * menu (a Radix dialog: focus is trapped, Esc closes it, the page behind
 * can't scroll) that holds every destination the header has, plus the
 * account links and Sign out.
 *
 * `classesVisible` comes from the root layout (a cached server read of both
 * classes switches), so the Classes link is in the server HTML from the start
 * rather than popping in after load.
 */
export function Navbar({ classesVisible = false }: { classesVisible?: boolean } = {}) {
  const pathname = usePathname();
  const classesTagNew = React.useSyncExternalStore(neverChanges, tagStillNew, tagOnServer);
  const router = useRouter();
  const [me, setMe] = React.useState<Me>({
    authed: false,
    profile: null,
    isAdmin: false,
    isSuperAdmin: false,
  });
  const [loaded, setLoaded] = React.useState(false);
  const [menuOpen, setMenuOpen] = React.useState(false);
  // The page `me` was last read from the server on, until the username-step
  // check below has looked at it once. The header outlives client
  // navigations, so after that the answer may be from before the person kept
  // or chose a name.
  const meReadOn = React.useRef<string | null>(null);

  // Auth is fetched client-side so the root layout can stay static/cacheable.
  React.useEffect(() => {
    let active = true;
    const load = () =>
      fetch("/api/me", { cache: "no-store" })
        .then((r) => r.json())
        .then((d) => {
          if (active) {
            meReadOn.current = window.location.pathname;
            setMe(d);
            setLoaded(true);
          }
        })
        .catch(() => active && setLoaded(true));
    load();
    const supabase = createClient();
    const { data: sub } = supabase.auth.onAuthStateChange(() => load());
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  // THE USERNAME STEP, on pages that don't ask for it themselves (lessons,
  // articles, tools: most of them are static). An account still carrying a
  // generated username goes to /account/username once, and comes back here
  // after. The signed-in pages that need a settled name (dashboard, start,
  // bookmarks, profile) redirect on the server instead.
  const usernameGenerated = me.authed && me.profile?.username_generated === true;
  React.useEffect(() => {
    if (!loaded || !usernameGenerated) return;
    const fresh = meReadOn.current === pathname;
    meReadOn.current = null;
    if (usernameStepExempt(pathname)) return;
    const here = () => usernameStepHref(window.location.pathname + window.location.search);
    if (fresh) {
      router.replace(here());
      return;
    }
    // Stale: ask the server again before sending anyone anywhere.
    let active = true;
    fetch("/api/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: Me) => {
        if (!active) return;
        if (d.authed && d.profile?.username_generated === true) router.replace(here());
        else setMe(d);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [loaded, usernameGenerated, pathname, router]);

  const { authed, profile, email, isAdmin, isSuperAdmin } = me;

  // Tell the rest of the chrome (the logo, the footer) who is reading, so
  // they can point at the signed-in pages without asking the server again.
  const ownerAgent = authed && me.ownerAgent === true;
  React.useEffect(() => {
    if (!loaded) return;
    setViewerSignedIn(authed);
    setViewerOwnerAgent(ownerAgent);
  }, [loaded, authed, ownerAgent]);

  const signOut = useSignOut();
  const openSearch = () => window.dispatchEvent(new Event("open-search"));
  const who = profile?.full_name || profile?.username || "Your account";

  const items = navFor(authed, classesVisible);
  const primary = items.filter((i) => PRIMARY.has(i.href));
  const more = items.filter((i) => !PRIMARY.has(i.href));
  const moreActive = more.some((i) => isActive(pathname, i.href));
  const closeMenu = () => setMenuOpen(false);

  /** The account destinations, shared by the dropdown and the phone menu. */
  const accountLinks: { href: string; label: string }[] = [
    { href: "/dashboard", label: "Dashboard" },
    { href: "/profile", label: "Profile" },
    { href: "/teams", label: "My team" },
    { href: "/bookmarks", label: "Bookmarks" },
    { href: "/settings", label: "Settings" },
    ...(isAdmin ? [{ href: "/admin", label: "Admin" }] : []),
    // Under Admin rather than beside it: /admin/team is the one desk inside
    // the panel an ordinary admin can't open. "Admin team", not "Team": "My
    // team" above is the reader's own FRC team.
    ...(isSuperAdmin ? [{ href: "/admin/team", label: "Admin team" }] : []),
  ];

  const newTag = (item: NavItem) =>
    item.isNew && classesTagNew ? (
      <span className="site-link__new">
        <span className="sr-only">, </span>new
      </span>
    ) : null;

  return (
    <>
      <header className="site-head">
        <div className="wrap site-head__row">
          <Logo />

          <nav aria-label="Main" className="site-head__links">
            {primary.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className="site-link"
                >
                  {HEADER_LABEL[item.href] ?? item.label}
                  {newTag(item)}
                </Link>
              );
            })}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button type="button" className="site-link" data-active={moreActive ? "" : undefined}>
                  More
                  <Caret />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-56">
                {more.map((item) => (
                  <DropdownMenuItem key={item.href} asChild>
                    <Link href={item.href} aria-current={isActive(pathname, item.href) ? "page" : undefined}>
                      {item.label}
                    </Link>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </nav>

          <div className="site-head__end">
            <button
              type="button"
              onClick={openSearch}
              className="search-btn"
              aria-label="Search lessons and articles"
            >
              <SearchIcon />
              <span>Search</span>
              <kbd aria-hidden="true">&#8984;K</kbd>
            </button>

            {!loaded ? (
              <Skeleton className="wide-only size-10 rounded-full" />
            ) : authed ? (
              <div className="wide-only">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button type="button" className="acct-btn" aria-label="Account menu">
                      <Avatar
                        name={profile?.full_name || profile?.username || email}
                        seed={profile?.id}
                        className="h-9 w-9"
                      />
                      <Caret />
                    </button>
                  </DropdownMenuTrigger>

                  <DropdownMenuContent className="w-64">
                    <DropdownMenuLabel>
                      <div className="truncate text-[15px] font-semibold">{who}</div>
                      <div className="small truncate">{email}</div>
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {accountLinks.map((l) => (
                      <DropdownMenuItem key={l.href} asChild>
                        <Link href={l.href}>{l.label}</Link>
                      </DropdownMenuItem>
                    ))}
                    <DropdownMenuSeparator />
                    {/* preventDefault keeps the menu open, so "Signing out" and
                        an error stay in view. On success the page reloads. */}
                    <DropdownMenuItem
                      disabled={signOut.busy}
                      onSelect={(e) => {
                        e.preventDefault();
                        // run() also drops any unsent teacher draft, so it
                        // doesn't outlive the session on a shared computer.
                        void signOut.run();
                      }}
                    >
                      {signOut.busy ? "Signing out" : "Sign out"}
                    </DropdownMenuItem>
                    {signOut.error && (
                      <p className="error mx-3 my-1.5" role="alert">
                        {signOut.error}
                      </p>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            ) : (
              <>
                <Link href="/login" className="site-link wide-only">
                  Sign in
                </Link>
                {/* Ink, not green: the header is on every screen, and green
                    belongs to the page's own one main action. */}
                <Link href="/signup" className="btn btn--ink btn--sm wide-only">
                  Get started
                </Link>
              </>
            )}

            {/* The full-screen menu, under 1024px. */}
            <DialogPrimitive.Root open={menuOpen} onOpenChange={setMenuOpen}>
              <DialogPrimitive.Trigger asChild>
                <button type="button" className="menu-btn" aria-label="Open the menu">
                  <MenuIcon />
                </button>
              </DialogPrimitive.Trigger>
              <DialogPrimitive.Portal>
                <DialogPrimitive.Content className="menu-sheet" aria-describedby={undefined}>
                  <DialogPrimitive.Title className="vh">Menu</DialogPrimitive.Title>
                  <div className="wrap menu-sheet__top">
                    <span onClickCapture={closeMenu}>
                      <Logo />
                    </span>
                    <DialogPrimitive.Close asChild>
                      <button type="button" className="menu-btn menu-btn--close" aria-label="Close the menu">
                        <CloseIcon />
                      </button>
                    </DialogPrimitive.Close>
                  </div>

                  <div className="wrap menu-sheet__body">
                    <nav aria-label="Main" className="menu-sheet__main">
                      {primary.map((item) => {
                        const active = isActive(pathname, item.href);
                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            onClick={closeMenu}
                            aria-current={active ? "page" : undefined}
                          >
                            <span className="inline-flex items-center gap-2">
                              {HEADER_LABEL[item.href] ?? item.label}
                              {newTag(item)}
                            </span>
                            <Led on={active} />
                          </Link>
                        );
                      })}
                    </nav>

                    <nav aria-label="More" className="menu-sheet__more">
                      {more.map((item) => (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={closeMenu}
                          aria-current={isActive(pathname, item.href) ? "page" : undefined}
                        >
                          {item.label}
                        </Link>
                      ))}
                    </nav>

                    {loaded && authed ? (
                      <div className="menu-sheet__h">
                        <div className="flex items-center gap-3">
                          <Avatar
                            name={profile?.full_name || profile?.username || email}
                            seed={profile?.id}
                          />
                          <div className="min-w-0">
                            <p className="truncate font-semibold">{who}</p>
                            <p className="small truncate">{email}</p>
                          </div>
                        </div>
                        <nav aria-label="Your account" className="menu-sheet__more">
                          {accountLinks.map((l) => (
                            <Link key={l.href} href={l.href} onClick={closeMenu}>
                              {l.label}
                            </Link>
                          ))}
                        </nav>
                        <div className="menu-sheet__acts">
                          <button
                            type="button"
                            className="btn btn--line btn--full"
                            disabled={signOut.busy}
                            onClick={() => void signOut.run()}
                          >
                            {signOut.busy ? "Signing out" : "Sign out"}
                          </button>
                          {signOut.error && (
                            <p className="error" role="alert">
                              {signOut.error}
                            </p>
                          )}
                        </div>
                      </div>
                    ) : loaded ? (
                      <div className="menu-sheet__acts">
                        <Link href="/signup" className="btn btn--go btn--full" onClick={closeMenu}>
                          Create a free account
                          <Arrow />
                        </Link>
                        <Link href="/login" className="btn btn--line btn--full" onClick={closeMenu}>
                          Sign in
                        </Link>
                      </div>
                    ) : null}
                  </div>
                </DialogPrimitive.Content>
              </DialogPrimitive.Portal>
            </DialogPrimitive.Root>
          </div>
        </div>
      </header>
      {/* Outside the header on purpose: a fixed card inside a sticky header can
          end up positioned against the header instead of the window. */}
      <EmailChoicePrompt show={authed && !!me.emailPrompt} />
    </>
  );
}
