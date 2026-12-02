import type { StaticImageData } from "next/image";
import robotOnField from "../../../public/images/trailer/robot-on-field.jpg";
import robotMechanism from "../../../public/images/trailer/robot-mechanism.jpg";
import robotWithPhone from "../../../public/images/trailer/robot-with-phone.jpg";
import fieldWide from "../../../public/images/trailer/field-wide.jpg";

/**
 * The trailer stills: 3D renders from LearnFRC's own trailer, 1600x900.
 * Team 5835 gave permission to show its number. Static imports, so next/image
 * gets the size and a blur placeholder for free.
 *
 * Use them through <Still> or <PhotoBand>, never with a caption under them.
 * `focus` is the object-position that keeps the subject in frame when the
 * still is cropped. docs/DESIGN.md says which still suits which page: a
 * still goes only where it clearly shows that page's subject. tablet-lesson,
 * phone-lesson, quiz-and-gear and can-wiring are left out on purpose (old
 * site UI, marker strokes or a label burned in); their files stay in
 * public/images/trailer.
 */
export type TrailerStill = {
  src: StaticImageData;
  alt: string;
  /** CSS object-position that keeps the subject in a crop. */
  focus: string;
};

export const stills = {
  /** The lit 5835 robot alone on a dark field. The homepage hero. */
  robotOnField: {
    src: robotOnField,
    alt: "Team 5835's robot lit up on a dark practice field",
    focus: "32% 50%",
  },
  /** Dark close-up of an aluminium frame, motors and blue pneumatic tubing.
      The Mechanical department and the homepage's build card. */
  robotMechanism: {
    src: robotMechanism,
    alt: "Close-up of a robot's aluminium frame, motors and blue pneumatic tubing",
    focus: "45% 50%",
  },
  /** A phone showing an article, leaning on the drivetrain. Shows no page's
      subject: don't use it. Only /apply/teach still has it; drop this entry
      when that page lets it go. */
  robotWithPhone: {
    src: robotWithPhone,
    alt: "A phone open on a LearnFRC article about swerve module offsets, leaning on a robot's drivetrain",
    focus: "56% 64%",
  },
  /** A wide dark field, the robot small at the left. Only as the trailer link. */
  fieldWide: {
    src: fieldWide,
    alt: "Team 5835's robot small at the edge of a wide, empty FRC field",
    focus: "20% 80%",
  },
} satisfies Record<string, TrailerStill>;

export type StillName = keyof typeof stills;
