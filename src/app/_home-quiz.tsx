"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { OptMark } from "@/components/ui/icons";
import { useStaticMotion } from "@/components/perf-mode";

// question 2 of 3 from How a Match Works, word for word
const QUESTION = {
  text: "What is the defining characteristic of the Autonomous period?",
  options: [
    "Robots run only pre-written code and sensors, no driver input",
    "Human drivers steer the robots with joysticks from the driver station",
    "Only designated human players may score points, never the robots",
    "Robots stay powered down and are not permitted to move at all here",
  ],
  answer: 0,
  why: "During Autonomous, for the opening 20 seconds, drivers cannot touch the controls. The robot acts on its own pre-written code, sensors, cameras and odometry.",
};

const KEYS = ["A", "B", "C", "D"];

/**
 * The homepage's quiz frame: one real question that checks itself. Pick an
 * answer and its tick or cross draws, the right one turns green, the reason
 * rises in and the question's pip fills. "Pick again" resets it. Nothing is
 * saved: it's a sample, and it says no account is needed.
 */
export function HomeQuiz() {
  const [picked, setPicked] = React.useState<number | null>(null);
  const still = useStaticMotion();
  const first = React.useRef<HTMLButtonElement>(null);
  const pip = React.useRef<HTMLElement>(null);
  const done = picked !== null;
  const ok = picked === QUESTION.answer;

  // pick an answer, once
  const choose = (i: number) => {
    if (done) return;
    setPicked(i);
    if (!still) {
      pip.current?.animate([{ transform: "scaleY(1.8)" }, { transform: "none" }], {
        duration: 380,
        easing: "cubic-bezier(.34,1.56,.64,1)",
      });
    }
  };

  // back to the unanswered question
  const reset = () => {
    setPicked(null);
    first.current?.focus();
  };

  return (
    <div className="frame">
      <div className="frame__bar">
        <span>Getting Started with FRC</span>
        <b>Question 2 of 3</b>
      </div>
      <div className="frame__body">
        <div className={cn("q", done && "is-done")}>
          <p className="q__text text-[22px]" id="home-q">
            {QUESTION.text}
          </p>
          <div className="q__opts" role="group" aria-labelledby="home-q">
            {QUESTION.options.map((o, i) => {
              const right = done && i === QUESTION.answer;
              const wrong = done && i === picked && !ok;
              return (
                <button
                  key={o}
                  ref={i === 0 ? first : undefined}
                  type="button"
                  className={cn("opt min-h-[62px] px-4 py-3.5", right && "is-right", wrong && "is-wrong")}
                  aria-pressed={i === picked}
                  aria-disabled={done || undefined}
                  onClick={() => choose(i)}
                >
                  <span className="opt__key">{KEYS[i]}</span>
                  <span>{o}</span>
                  <OptMark />
                </button>
              );
            })}
          </div>
          <div aria-live="polite">
            {done ? (
              <p className="q__why is-in">
                <strong>{ok ? "Right. " : "Not this one. "}</strong>
                {QUESTION.why}
              </p>
            ) : null}
          </div>
        </div>
      </div>
      <div className="frame__foot">
        {done ? (
          <button type="button" className="tlink" onClick={reset}>
            <span>Pick again</span>
          </button>
        ) : (
          <p className="small">No account needed to answer.</p>
        )}
        <div className="qpips" aria-hidden="true">
          <i />
          <i
            ref={pip}
            className={cn(!done && "is-now", done && ok && "is-right", done && !ok && "is-wrong")}
          />
          <i />
        </div>
      </div>
    </div>
  );
}
