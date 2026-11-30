import { NOT_CLASS_REVIEWER } from "@/lib/app/class-reviewers";
import { AdminLocked } from "@/components/admin/desk";

/**
 * What a signed-in account that isn't a class reviewer sees on the holds and
 * playbook pages. The same locked page the reports desk uses, with its own
 * reason.
 */
export function ClassReviewLocked({ what }: { what: string }) {
  return (
    <AdminLocked title="Class reviewers only">
      {what} {NOT_CLASS_REVIEWER} Nothing is wrong with your account.
    </AdminLocked>
  );
}
