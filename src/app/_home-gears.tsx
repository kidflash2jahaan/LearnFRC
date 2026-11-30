"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Stepper } from "@/components/ui/stepper";
import { useStaticMotion } from "@/components/perf-mode";
import s from "./_home.module.css";

const W = 520;
const H = 250;

// one spur gear outline as an SVG path
function gearPath(n: number, m: number, cx: number, cy: number) {
  const r = (m * n) / 2;
  const ra = r + m;
  const rd = r - 1.25 * m;
  const step = (2 * Math.PI) / n;
  const rootHalf = step * 0.29;
  const tipHalf = step * 0.15;
  const P = (rad: number, a: number) =>
    `${(cx + rad * Math.cos(a)).toFixed(2)} ${(cy + rad * Math.sin(a)).toFixed(2)}`;
  let d = "";
  for (let i = 0; i < n; i++) {
    const a = i * step;
    d += `${i ? " L" : "M"}${P(rd, a - rootHalf)} L${P(ra, a - tipHalf)} L${P(ra, a + tipHalf)} L${P(rd, a + rootHalf)}`;
    d += ` A${rd.toFixed(2)} ${rd.toFixed(2)} 0 0 1 ${P(rd, a + step - rootHalf)}`;
  }
  return `${d} Z`;
}

// sizes and centres for a meshing pair that fits the stage
function layout(t1: number, t2: number) {
  // module (tooth size) so both gears fit
  const m = Math.min((W - 48) / (t1 + t2 + 2), (H - 28) / (Math.max(t1, t2) + 2));
  const ra1 = m * (t1 / 2 + 1);
  const dist = (m * (t1 + t2)) / 2;
  const left = (W - m * (t1 + t2 + 2)) / 2;
  const cy = H / 2;
  const c1 = left + ra1;
  const c2 = c1 + dist;
  // half a tooth on an even gear so the teeth mesh
  const off = t2 % 2 === 0 ? 180 / t2 : 0;
  const r1 = (m * t1) / 2;
  const r2 = (m * t2) / 2;
  const holes =
    t2 >= 30
      ? Array.from({ length: 6 }, (_, k) => {
          const a = (k * Math.PI) / 3;
          return { cx: c2 + r2 * 0.56 * Math.cos(a), cy: cy + r2 * 0.56 * Math.sin(a), r: r2 * 0.17 };
        })
      : [];
  return { m, cy, c1, c2, off, r1, r2, holes };
}

// trims a ratio to two decimals
const fmt = (n: number) => (Math.round(n * 100) / 100).toString();

/**
 * A working single-stage gear ratio calculator. The two steppers redraw two
 * real meshing gears, the ratio and its sentence update, and "Turn the pinion
 * once" spins them at the true ratio. Under reduced motion the turn jumps to
 * its end.
 */
export function GearDemo() {
  const [t1, setT1] = React.useState(12);
  const [t2, setT2] = React.useState(60);
  const [touched, setTouched] = React.useState(false);
  const still = useStaticMotion();
  const pin = React.useRef<SVGGElement>(null);
  const big = React.useRef<SVGGElement>(null);
  const angle = React.useRef(0);

  const g = layout(t1, t2);
  const r = t2 / t1;
  const text =
    r >= 1
      ? `The output turns ${fmt(r)} times slower than the motor, with ${fmt(r)} times the torque, before friction losses.`
      : `The output turns ${fmt(1 / r)} times faster than the motor, with less torque. That's an overdrive.`;

  // new teeth, new gears: they start from rest
  const teeth = (set: (n: number) => void) => (n: number) => {
    angle.current = 0;
    setTouched(true);
    set(n);
  };

  // one full turn of the pinion, the gear at the true ratio
  const turn = () => {
    const from = angle.current;
    const to = from + 360;
    angle.current = to;
    const opts: KeyframeAnimationOptions = {
      duration: still ? 1 : 1800,
      easing: "cubic-bezier(.55,0,.25,1)",
      fill: "forwards",
    };
    pin.current?.animate([{ transform: `rotate(${from}deg)` }, { transform: `rotate(${to}deg)` }], opts);
    big.current?.animate(
      [{ transform: `rotate(${(-from * t1) / t2}deg)` }, { transform: `rotate(${(-to * t1) / t2}deg)` }],
      opts,
    );
  };

  return (
    <div className="frame" role="group" aria-labelledby="gear-h">
      <div className="frame__bar">
        <b id="gear-h">Gear Ratio</b>
        <span>Single stage</span>
      </div>
      <div className={s.stage}>
        <svg
          className={s.gears}
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={`A ${t1}-tooth pinion meshing with a ${t2}-tooth gear`}
        >
          {/* keyed on the teeth, so a new pair starts from rest */}
          <g key={`big-${t1}-${t2}`} ref={big} className={cn(s.big, s.spin)}>
            <g transform={`rotate(${g.off.toFixed(3)} ${g.c2.toFixed(2)} ${g.cy})`}>
              <path d={gearPath(t2, g.m, g.c2, g.cy)} />
              {g.holes.map((h, k) => (
                <circle key={k} cx={h.cx.toFixed(2)} cy={h.cy.toFixed(2)} r={h.r.toFixed(2)} />
              ))}
              <circle className={s.hub} cx={g.c2.toFixed(2)} cy={g.cy} r={Math.max(4, g.r2 * 0.12).toFixed(2)} />
            </g>
          </g>
          <g key={`pin-${t1}-${t2}`} ref={pin} className={cn(s.pin, s.spin)}>
            <path d={gearPath(t1, g.m, g.c1, g.cy)} />
            <circle className={s.hub} cx={g.c1.toFixed(2)} cy={g.cy} r={Math.max(3, g.r1 * 0.22).toFixed(2)} />
          </g>
        </svg>
      </div>
      <div className={s.inputs}>
        <Stepper
          id="gear-pinion"
          label="Pinion teeth (motor side)"
          value={t1}
          onChange={teeth(setT1)}
          min={8}
          max={40}
          decLabel="One tooth fewer on the pinion"
          incLabel="One tooth more on the pinion"
        />
        <Stepper
          id="gear-driven"
          label="Gear teeth (output side)"
          value={t2}
          onChange={teeth(setT2)}
          min={8}
          max={84}
          decLabel="One tooth fewer on the gear"
          incLabel="One tooth more on the gear"
        />
      </div>
      <div className={s.out} aria-live="polite">
        <p className={s.ratio}>
          <span key={fmt(r)} className={touched && !still ? s.pop : undefined}>
            {fmt(r)}
          </span>
          :1
        </p>
        <p className="small">{text}</p>
      </div>
      <button type="button" className={cn("btn btn--ink", s.spinBtn)} onClick={turn}>
        Turn the pinion once
      </button>
    </div>
  );
}
