"use client";

import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { getBiggestLead, getLongestRun, type LoggedSet } from "@/lib/point-log";

const COLORS = { a: "#EA580C", b: "#2563EB" };
const MIN_SCALE = 5;

type TeamNames = { a: string; b: string };

const plural = (count: number) => `${count} ${count === 1 ? "point" : "points"}`;

/** One bar for each point: up when Team A is ahead, down when Team B is ahead. */
function SetChart({ set, names, scale }: { set: LoggedSet; names: TeamNames; scale: number }) {
  const { scores, setNumber } = set;
  const [selected, setSelected] = useState<number | null>(null);
  const lastIndex = scores.length - 1;
  // A live set grows, and an undone point shrinks it.
  const index = Math.min(selected ?? lastIndex, lastIndex);
  const shown = scores[index];
  const lead = getBiggestLead(scores);
  const run = getLongestRun(scores);

  const selectAt = (event: PointerEvent<HTMLDivElement>) => {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    const position = Math.floor(((event.clientX - left) / width) * scores.length);
    setSelected(Math.max(0, Math.min(lastIndex, position)));
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const target = {
      ArrowLeft: index - 1,
      ArrowRight: index + 1,
      Home: 0,
      End: lastIndex,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    setSelected(Math.max(0, Math.min(lastIndex, target)));
  };

  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-base font-black uppercase">Set {setNumber}</h3>
        <p className="text-sm font-semibold text-slate-600">
          Point {index + 1}:{" "}
          <span className="text-base font-black tabular-nums text-slate-900">
            {shown.a}-{shown.b}
          </span>
        </p>
      </div>

      <div
        role="slider"
        tabIndex={0}
        aria-label={`Set ${setNumber}, score after each point`}
        aria-valuemin={1}
        aria-valuemax={scores.length}
        aria-valuenow={index + 1}
        aria-valuetext={`Point ${index + 1}: ${names.a} ${shown.a}, ${names.b} ${shown.b}`}
        onPointerDown={selectAt}
        onPointerMove={selectAt}
        onPointerLeave={(event) => {
          if (event.pointerType === "mouse") setSelected(null);
        }}
        onKeyDown={onKeyDown}
        className="relative mt-2 flex h-36 cursor-crosshair touch-pan-y rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
      >
        <div className="absolute inset-x-0 top-1/2 h-px bg-slate-300" />
        {scores.map(({ a, b }, i) => {
          const side = a > b ? "a" : "b";
          const isShown = i === selected;
          return (
            <div
              key={i}
              className={`relative min-w-0 flex-1 px-px ${isShown ? "bg-slate-100" : ""}`}
            >
              {a !== b && (
                <div
                  className={`mx-auto max-w-6 ${side === "a" ? "rounded-t-[3px]" : "rounded-b-[3px]"}`}
                  style={{
                    position: "relative",
                    height: `${(Math.abs(a - b) / scale) * 50}%`,
                    top: side === "a" ? `${50 - ((a - b) / scale) * 50}%` : "50%",
                    backgroundColor: COLORS[side],
                  }}
                />
              )}
            </div>
          );
        })}
      </div>

      <p className="mt-2 text-sm font-semibold text-slate-600">
        Biggest lead: {names[lead.side]} by {lead.points}. Longest run: {names[run.side]},{" "}
        {plural(run.points)}.
      </p>
    </div>
  );
}

export default function PointChart({ sets, names }: { sets: LoggedSet[]; names: TeamNames }) {
  // The same scale for every set, so their leads can be compared.
  const scale = Math.max(MIN_SCALE, ...sets.map((set) => getBiggestLead(set.scores).points));

  return (
    <>
      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm font-bold text-slate-700">
        {(["a", "b"] as const).map((side) => (
          <li key={side} className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-sm" style={{ backgroundColor: COLORS[side] }} />
            {names[side]} ahead {side === "a" ? "(up)" : "(down)"}
          </li>
        ))}
      </ul>
      <div
        className={`mt-5 grid gap-x-8 gap-y-7 ${
          sets.length === 1 ? "" : sets.length === 2 ? "md:grid-cols-2" : "md:grid-cols-2 lg:grid-cols-3"
        }`}
      >
        {sets.map((set) => (
          <SetChart key={set.setNumber} set={set} names={names} scale={scale} />
        ))}
      </div>
      <details className="mt-5 text-sm text-slate-700">
        <summary className="cursor-pointer py-2 font-bold text-orange-700">
          Show every score
        </summary>
        {sets.map((set) => (
          <p key={set.setNumber} className="mt-2 font-semibold leading-relaxed tabular-nums">
            <span className="font-black">Set {set.setNumber}:</span>{" "}
            {set.scores.map(({ a, b }) => `${a}-${b}`).join(", ")}
          </p>
        ))}
      </details>
    </>
  );
}
