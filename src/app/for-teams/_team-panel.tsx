/**
 * The team roster as it looks on day one: the columns a mentor will see, and
 * one honest row for you. No sample names: nothing on this page shows a
 * member who doesn't exist.
 *
 * Server Component.
 */
export function RosterSheet() {
  return (
    <div className="frame">
      <div className="frame__bar">
        <b>Your team&rsquo;s roster</b>
        <span>Day one</span>
      </div>
      <div className="frame__body">
        {/* A short table, but at 320px with the text size turned up the head
            row can still overflow, so it scrolls in place, never the page. */}
        <div className="scroll-x">
          <table className="table">
            <caption className="vh">
              What a team roster shows: each member, their department and their XP.
            </caption>
            <thead>
              <tr>
                <th scope="col">Member</th>
                <th scope="col">Department</th>
                <th scope="col" className="num-col">
                  XP
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <span className="flex items-center gap-2.5">
                    <span className="avatar size-8 text-[11px]" aria-hidden="true">
                      You
                    </span>
                    <span className="font-medium">You</span>
                  </span>
                </td>
                <td className="text-muted">Not picked yet</td>
                <td className="num-col">0</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="small mt-5">
          Everyone who signs up with your team number joins this list by themselves. Nobody has
          to be invited, and nobody has to approve anyone.
        </p>
      </div>
    </div>
  );
}
