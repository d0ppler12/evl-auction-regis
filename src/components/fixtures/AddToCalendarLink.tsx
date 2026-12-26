"use client";

import { useEffect, useState } from "react";
import { CalendarPlus } from "lucide-react";
import { getCalendarEvent, getGoogleCalendarUrl, type CalendarMatch } from "@/lib/match-calendar";

/** Opens Apple Calendar on iPhone, iPad and Mac, and Google Calendar everywhere else. */
export default function AddToCalendarLink({
  match,
  className = "",
}: {
  match: CalendarMatch;
  className?: string;
}) {
  const [device, setDevice] = useState<{ isApple: boolean; origin: string } | null>(null);

  useEffect(() => {
    setDevice({
      isApple: /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent),
      origin: window.location.origin,
    });
  }, []);

  const event = getCalendarEvent(match, device?.origin ?? "");
  if (!event) return null;

  const linkProps = device?.isApple
    ? { href: `/api/public/fixtures/${match.id}/match.ics` }
    : { href: getGoogleCalendarUrl(event), target: "_blank", rel: "noopener noreferrer" };

  return (
    <a
      {...linkProps}
      aria-label={`Add ${event.title} to calendar`}
      className={`min-h-11 flex items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-sm font-bold text-orange-700 transition-colors ${className}`}
    >
      <CalendarPlus className="w-4 h-4" /> Add to calendar
    </a>
  );
}
