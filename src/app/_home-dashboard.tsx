"use client";

import * as React from "react";
import { Segmented } from "@/components/ui/segmented";
import s from "./_home.module.css";

const BOARDS = [
  { value: "week", label: "This week", you: "You", score: "0 XP", note: "Clear your first quiz to get on this week's board." },
  { value: "all", label: "All time", you: "You", score: "0 XP", note: "Every quiz you clear adds to your all-time total." },
  { value: "teams", label: "Teams", you: "Your team", score: "No team yet", note: "Join your team's page to see it on the team board." },
] as const;

/**
 * What a free account looks like on day one, with honest zeros: XP, badges,
 * certificates, the three leaderboards and one department's certificate
 * pips. No invented users. The leaderboard switch is a real tablist.
 */
export function DayOne({ deptCount, safetyLessons }: { deptCount: number; safetyLessons: number }) {
  const [board, setBoard] = React.useState<string>("week");

  return (
    <div className="frame">
      <div className="frame__bar">
        <b>Your dashboard</b>
        <span>Day one</span>
      </div>
      <div className={s.dashGrid}>
        <div className={s.stats}>
          <div>
            <p className={s.n}>0</p>
            <p className="label">XP</p>
          </div>
          <div>
            <p className={s.n}>0</p>
            <p className="label">Badges</p>
          </div>
          <div>
            <p className={s.n}>
              0{deptCount > 0 ? <span> of {deptCount}</span> : null}
            </p>
            <p className="label">Certificates</p>
          </div>
        </div>

        <div className={s.board}>
          <Segmented
            id="home-lb"
            label="Leaderboard"
            value={board}
            onChange={setBoard}
            options={BOARDS.map((b) => ({ value: b.value, label: b.label, controls: `home-lb-${b.value}-panel` }))}
          />
          {BOARDS.map((b) => (
            <div
              key={b.value}
              id={`home-lb-${b.value}-panel`}
              role="tabpanel"
              aria-labelledby={`home-lb-${b.value}`}
              className={s.lb}
              hidden={board !== b.value}
            >
              <div className={s.lbRow}>
                <span>#</span>
                <span>{b.you}</span>
                <span>{b.score}</span>
              </div>
              <p className={s.lbNote}>{b.note}</p>
            </div>
          ))}
        </div>

        <div className={s.cert}>
          <div className={s.certHead}>
            <p className="font-medium">Safety certificate</p>
            {safetyLessons > 0 ? <p className="label">0 of {safetyLessons}</p> : null}
          </div>
          {/* two rows of pips, one per Safety lesson */}
          {safetyLessons > 0 ? (
            <div
              className="pips"
              style={{ "--pips": Math.ceil(safetyLessons / 2) } as React.CSSProperties}
              aria-hidden="true"
            >
              {Array.from({ length: safetyLessons }, (_, i) => (
                <i key={i} />
              ))}
            </div>
          ) : null}
          <p className="small">
            {safetyLessons > 0
              ? `Clear all ${safetyLessons} Safety quizzes to earn it. Every department has one.`
              : "Clear every Safety quiz to earn it. Every department has one."}
          </p>
        </div>
      </div>
    </div>
  );
}
