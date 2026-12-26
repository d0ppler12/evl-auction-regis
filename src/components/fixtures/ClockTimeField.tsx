"use client";

import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Clock } from "lucide-react";
import { formatTime, parseMatchTime } from "@/lib/format-datetime";

type Period = "AM" | "PM";
type Hand = "hour" | "minute";

const HOURS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const MINUTES = HOURS.map((_, i) => i * 5);
// Offered first for a fixture with no time yet.
const DEFAULT_MINUTES = 17 * 60;

const pad = (n: number) => String(n).padStart(2, "0");

/** A form field that opens a clock face, and gives the time as "05:00 PM". */
export default function ClockTimeField({
  value,
  onChange,
  className = "",
}: {
  value: string;
  onChange: (time: string) => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [hand, setHand] = useState<Hand>("hour");
  const [hour, setHour] = useState(5);
  const [minute, setMinute] = useState(0);
  const [period, setPeriod] = useState<Period>("PM");

  const handleOpenChange = (next: boolean) => {
    if (next) {
      const start = parseMatchTime(value)?.minutes ?? DEFAULT_MINUTES;
      setHour(Math.floor(start / 60) % 12 || 12);
      setMinute(start % 60);
      setPeriod(start >= 720 ? "PM" : "AM");
      setHand("hour");
    }
    setOpen(next);
  };

  const finish = (time: string) => {
    onChange(time);
    setOpen(false);
  };

  const numbers = hand === "hour" ? HOURS : MINUTES;
  const selected = hand === "hour" ? hour : minute;
  const angle = hand === "hour" ? hour * 30 : minute * 6;

  const digitClass = (active: boolean) =>
    `rounded-xl px-3 py-1 text-5xl font-black tabular-nums transition-colors ${
      active ? "bg-orange-100 text-orange-800" : "text-slate-700 hover:bg-slate-100"
    }`;

  return (
    <Dialog.Root open={open} onOpenChange={handleOpenChange}>
      <Dialog.Trigger asChild>
        <button
          type="button"
          aria-label={value ? `Match time, ${formatTime(value)}` : "Choose match time"}
          className={`${className} flex items-center justify-between gap-2 text-left`}
        >
          <span className={value ? "" : "text-slate-500"}>
            {value ? formatTime(value) : "Choose time"}
          </span>
          <Clock className="h-5 w-5 shrink-0 text-orange-600" />
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[100] bg-slate-950/60" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed left-1/2 top-1/2 z-[101] max-h-[calc(100dvh-1rem)] w-[calc(100vw-2rem)] max-w-xs -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-3xl bg-white p-5 text-slate-900 shadow-2xl focus:outline-none"
        >
          <Dialog.Title className="text-sm font-bold text-slate-600">
            {hand === "hour" ? "Choose the hour" : "Choose the minutes"}
          </Dialog.Title>

          <div className="mt-3 flex items-center justify-center gap-1">
            <button
              type="button"
              aria-label={`Hour, ${hour}`}
              aria-pressed={hand === "hour"}
              onClick={() => setHand("hour")}
              className={digitClass(hand === "hour")}
            >
              {pad(hour)}
            </button>
            <span className="text-4xl font-black text-slate-400">:</span>
            <button
              type="button"
              aria-label={`Minutes, ${pad(minute)}`}
              aria-pressed={hand === "minute"}
              onClick={() => setHand("minute")}
              className={digitClass(hand === "minute")}
            >
              {pad(minute)}
            </button>
            <div className="ml-2 flex flex-col overflow-hidden rounded-xl border border-slate-300">
              {(["AM", "PM"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={period === option}
                  onClick={() => setPeriod(option)}
                  className={`h-11 w-12 text-sm font-black transition-colors ${
                    period === option
                      ? "bg-orange-500 text-slate-950"
                      : "bg-white text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>

          <div className="relative mx-auto mt-5 h-60 w-60 rounded-full bg-slate-100">
            <div
              className="absolute bottom-1/2 left-1/2 h-24 w-0.5 origin-bottom bg-orange-500"
              style={{ transform: `translateX(-50%) rotate(${angle}deg)` }}
            />
            <div className="absolute left-1/2 top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-orange-500" />
            {numbers.map((number, i) => {
              const radians = (i * 30 * Math.PI) / 180;
              const isSelected = number === selected;
              return (
                <button
                  key={`${hand}-${number}`}
                  type="button"
                  aria-label={hand === "hour" ? `${number} o'clock` : `${number} minutes`}
                  aria-pressed={isSelected}
                  onClick={() => {
                    if (hand === "hour") {
                      setHour(number);
                      setHand("minute");
                    } else {
                      setMinute(number);
                    }
                  }}
                  className={`absolute h-11 w-11 -translate-x-1/2 -translate-y-1/2 rounded-full text-base font-bold transition-colors ${
                    isSelected ? "bg-orange-500 text-slate-950" : "text-slate-800 hover:bg-slate-200"
                  }`}
                  style={{
                    left: `${50 + 40 * Math.sin(radians)}%`,
                    top: `${50 - 40 * Math.cos(radians)}%`,
                  }}
                >
                  {hand === "hour" ? number : pad(number)}
                </button>
              );
            })}
          </div>

          <div className="mt-5 flex items-center gap-2">
            {value && (
              <button
                type="button"
                onClick={() => finish("")}
                className="min-h-11 rounded-xl px-3 text-sm font-bold text-slate-600 hover:bg-slate-100"
              >
                Clear
              </button>
            )}
            <Dialog.Close className="ml-auto min-h-11 rounded-xl px-3 text-sm font-bold text-slate-700 hover:bg-slate-100">
              Cancel
            </Dialog.Close>
            <button
              type="button"
              onClick={() => finish(`${pad(hour)}:${pad(minute)} ${period}`)}
              className="min-h-11 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-5 text-sm font-black text-slate-950 hover:from-amber-300"
            >
              Set time
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
