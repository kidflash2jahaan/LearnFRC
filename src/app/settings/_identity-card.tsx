import { Avatar } from "@/components/ui/avatar";

/**
 * Whose settings these are: the card at the top of the settings rail.
 *
 * It answers "whose record am I editing" before the first field, and it
 * prints the three facts a member actually opens settings to check: their
 * team number, their XP, and how long they've been here. Everything on it is
 * read-only, which is why it is a card of figures and not another form.
 *
 * Server Component. It renders static text, so it ships no JavaScript.
 */
export function IdentityCard({
  displayName,
  handle,
  seed,
  roleLabel,
  isAdmin,
  xp,
  teamNumber,
  joined,
}: {
  displayName: string;
  handle: string;
  seed?: string;
  roleLabel: string;
  isAdmin: boolean;
  xp: number;
  teamNumber: number | null;
  joined: string | null;
}) {
  // `set` marks a fact that has a real value. An absent one is written in
  // words, muted, because "None yet" is not a number and shouldn't look like one.
  const facts: { label: string; value: string; set: boolean }[] = [
    {
      label: "FRC team",
      value: teamNumber ? String(teamNumber) : "None yet",
      set: teamNumber !== null,
    },
    { label: "XP earned", value: xp.toLocaleString("en-US"), set: true },
    { label: "Member since", value: joined ?? "Not recorded", set: joined !== null },
  ];

  return (
    <div className="card">
      <div className="flex items-center gap-4">
        <Avatar
          name={displayName}
          seed={seed}
          className="h-14 w-14 shrink-0 text-[17px]"
        />
        <div className="min-w-0">
          <p className="truncate font-display text-[20px] font-medium leading-tight tracking-[-0.01em]">
            {displayName}
          </p>
          <p className="small mt-0.5 truncate">{handle}</p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <span className="chip">{roleLabel}</span>
        {isAdmin && (
          <span className="chip chip--ink">Admin</span>
        )}
      </div>

      <dl className="mt-5 border-t border-line">
        {facts.map((f) => (
          <div
            key={f.label}
            className="flex items-baseline justify-between gap-4 border-b border-line py-3 last:border-b-0 last:pb-0"
          >
            <dt className="label">{f.label}</dt>
            <dd className={f.set ? "num text-[17px]" : "small text-right"}>{f.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
