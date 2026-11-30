import { Still } from "@/components/ui/still";

/**
 * The picture beside the 404: the wide, empty field with the 5835 robot
 * small at its edge. The page is missing; the field is still there.
 *
 * The file keeps its old path and export name so nothing else in `app/`
 * has to move. Server Component. Nothing moves.
 */
export function MissingSheet() {
  return (
    <Still
      name="fieldWide"
      ratio="4 / 3"
      sizes="(min-width: 1024px) 40vw, 100vw"
    />
  );
}
