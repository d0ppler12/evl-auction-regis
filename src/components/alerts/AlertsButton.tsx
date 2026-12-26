"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { Bell } from "lucide-react";
import { AlertsSheet } from "./AlertsSheet";

/** Opens the alert choices. Shows only a bell when `iconOnly` is set. */
export default function AlertsButton({
  iconOnly = false,
  className = "",
}: {
  iconOnly?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={iconOnly ? "Match alerts" : undefined}
        title={iconOnly ? "Match alerts" : undefined}
        className={className}
      >
        <Bell className="w-5 h-5" aria-hidden />
        {!iconOnly && "Get match alerts"}
      </button>
      {/* In the body, because the navbar's blur would trap a full-screen window inside it. */}
      {open && createPortal(<AlertsSheet onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}
