import type { StaticImageData } from "next/image";
import robotOnField from "../../../public/images/trailer/robot-on-field.jpg";
import robotMechanism from "../../../public/images/trailer/robot-mechanism.jpg";
import robotWithPhone from "../../../public/images/trailer/robot-with-phone.jpg";
import tabletLesson from "../../../public/images/trailer/tablet-lesson.jpg";
import phoneLesson from "../../../public/images/trailer/phone-lesson.jpg";
import quizAndGear from "../../../public/images/trailer/quiz-and-gear.jpg";
import fieldWide from "../../../public/images/trailer/field-wide.jpg";
import canWiring from "../../../public/images/trailer/can-wiring.jpg";

/**
 * The trailer stills: 3D renders from LearnFRC's own trailer, 1600x900.
 * Team 5835 gave permission to show its number. Static imports, so next/image
 * gets the size and a blur placeholder for free.
 *
 * Use them through <Still> or <PhotoBand>, never with a caption under them.
 * `focus` is the object-position that keeps the subject in frame when the
 * still is cropped. docs/DESIGN.md says which still suits which page.
 */
export type TrailerStill = {
  src: StaticImageData;
  alt: string;
  /** CSS object-position that keeps the subject in a crop. */
  focus: string;
};

export const stills = {
  /** The lit 5835 robot alone on a dark field. The hero and photo-band image. */
  robotOnField: {
    src: robotOnField,
    alt: "Team 5835's robot lit up on a dark practice field",
    focus: "32% 50%",
  },
  /** Dark close-up of an aluminium frame, motors and blue pneumatic tubing. */
  robotMechanism: {
    src: robotMechanism,
    alt: "Close-up of a robot's aluminium frame, motors and blue pneumatic tubing",
    focus: "45% 50%",
  },
  /** A phone showing an article, leaning on the drivetrain. */
  robotWithPhone: {
    src: robotWithPhone,
    alt: "A phone open on a LearnFRC article about swerve module offsets, leaning on a robot's drivetrain",
    focus: "56% 64%",
  },
  /** An iPad open on a lesson beside a scouting sheet. DON'T USE: the old site UI, blue marker strokes and graph paper are burned in. */
  tabletLesson: {
    src: tabletLesson,
    alt: "An iPad open on a LearnFRC lesson about paper scouting",
    focus: "28% 40%",
  },
  /** A phone on a safety lesson by a caster wheel. DON'T USE: the old site UI, marker strokes and graph paper are burned in. */
  phoneLesson: {
    src: phoneLesson,
    alt: "A phone showing a LearnFRC safety lesson beside a caster wheel",
    focus: "50% 60%",
  },
  /** A phone quiz beside a blue gear. A banner, handwriting and a marker ring are burned in: only use it zoomed to the gear (<Still zoom={1.9} origin="82% 100%" ratio="16 / 10" />). */
  quizAndGear: {
    src: quizAndGear,
    alt: "A phone showing a lesson quiz beside a blue spur gear",
    focus: "62% 70%",
  },
  /** A wide dark field, the robot small at the left. Room for words. */
  fieldWide: {
    src: fieldWide,
    alt: "Team 5835's robot small at the edge of a wide, empty FRC field",
    focus: "20% 80%",
  },
  /** CAN wiring close-up. Has a "can bus" label burned in at the top left. */
  canWiring: {
    src: canWiring,
    alt: "Close-up of yellow and green CAN wires clamped into a lever connector",
    focus: "55% 60%",
  },
} satisfies Record<string, TrailerStill>;

export type StillName = keyof typeof stills;
