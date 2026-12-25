/**
 * Formats an ISO date string (YYYY-MM-DD) into DD/MM/YYYY.
 */
export function formatDate(dateString?: string | null): string {
  if (!dateString) return "TBD";
  const [year, month, day] = dateString.split("-");
  if (!year || !month || !day) return dateString;
  return `${day}/${month}/${year}`;
}

/**
 * Formats match time into EVL 12-hour evening display.
 */
export function formatTime(timeStr?: string | null): string {
  if (!timeStr) return "TBD";
  const lower = timeStr.toLowerCase();
  if (lower.includes("am") || lower.includes("pm")) {
    return timeStr;
  }
  const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (match) {
    const hours = parseInt(match[1], 10);
    const minutes = match[2];
    if (hours >= 12) {
      const pmHours = hours === 12 ? 12 : hours - 12;
      return `${pmHours.toString().padStart(2, "0")}:${minutes} PM`;
    }
    if (hours >= 1 && hours <= 11) {
      return `${hours.toString().padStart(2, "0")}:${minutes} PM`;
    }
    if (hours === 0) return `12:${minutes} AM`;
  }
  return timeStr;
}

/** Reads times typed as "01:00 PM", "9.15 PM" or "05:30", where no suffix means evening. */
export function parseMatchTime(value?: string | null) {
  const match = value?.trim().match(/^(\d{1,2})[:.](\d{2})\s*(am|pm)?$/i);
  if (!match) return null;
  const hours = Number(match[1]);
  if (hours > 23 || Number(match[2]) > 59) return null;
  const suffix = match[3]?.toLowerCase() ?? (hours === 0 ? "am" : "pm");
  const hour12 = hours % 12 || 12;
  return {
    minutes: ((hours % 12) + (suffix === "pm" ? 12 : 0)) * 60 + Number(match[2]),
    label: `${hour12}:${match[2]} ${suffix.toUpperCase()}`,
  };
}
