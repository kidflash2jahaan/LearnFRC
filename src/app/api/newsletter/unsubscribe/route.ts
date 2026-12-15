import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { removeSubscriber } from "@/lib/newsletter";

export const dynamic = "force-dynamic";

/**
 * Takes one address off the newsletter list. POST only, two callers:
 *  - the "Take me off" button on /unsubscribe/list (a plain form, token in
 *    the body), which then lands back on that page with the result;
 *  - a mail app's own unsubscribe button (RFC 8058 one-click: token in the
 *    List-Unsubscribe URL, body "List-Unsubscribe=One-Click"), which only
 *    needs a 200.
 *
 * Never on GET: mail scanners open every link in a message, and one that
 * removed on open would take people off without asking them.
 */
export async function POST(req: Request) {
  const url = new URL(req.url);
  const form = await req.formData().catch(() => null);
  const token = url.searchParams.get("token") ?? form?.get("token");
  const result = await removeSubscriber(createAdminClient(), token);

  // a mail app's one-click: no page to show
  if (form?.get("List-Unsubscribe") === "One-Click") {
    const status = { removed: 200, "bad-token": 400, error: 500 }[result];
    return new NextResponse(null, { status });
  }

  const back = new URL("/unsubscribe/list", url);
  back.searchParams.set("done", result);
  // keep the token on a failure, so the page can offer the button again
  if (result === "error" && typeof token === "string") back.searchParams.set("token", token);
  return NextResponse.redirect(back, 303);
}
