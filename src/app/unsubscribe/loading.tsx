import { Skeleton } from "@/components/ui/skeleton";

/**
 * /unsubscribe is `force-dynamic` and writes before it renders: every visit
 * runs an UPDATE ... RETURNING against `profiles` to flip `email_opt_in`, and
 * nothing can be sent until Supabase answers. It's also reached almost
 * always as a cold page load from a link in an email, which is exactly where
 * a loading fallback pays: the card is on the page while the write is still
 * in flight instead of the reader staring at a blank tab.
 *
 * Geometry matches the SUCCESS branch of src/app/unsubscribe/page.tsx, where
 * a link from a mail we actually sent lands, with the real card drawn so its
 * edge doesn't appear late.
 */
export default function UnsubscribeLoading() {
  return (
    <div className="wrap page" aria-busy="true">
      <div className="max-w-[36rem]">
        <div className="card">
          {/* "Learning reminders" */}
          <Skeleton className="h-3.5 w-36" />

          {/* the headline, one line at this measure */}
          <Skeleton className="mt-4 h-9 w-4/5" />

          {/* the body, three lines */}
          <div className="mt-5">
            <Skeleton className="h-4" />
            <Skeleton className="mt-2.5 h-4" />
            <Skeleton className="mt-2.5 h-4 w-2/3" />
          </div>

          {/* the state line under the rule */}
          <div className="mt-6 flex items-center justify-between gap-6 border-t border-line pt-4">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-4 w-12" />
          </div>

          {/* the main action and the undo */}
          <div className="mt-6 flex flex-wrap gap-3">
            <Skeleton className="h-[52px] w-44 rounded-m" />
            <Skeleton className="h-[52px] w-52 rounded-m" />
          </div>
        </div>
      </div>
    </div>
  );
}
