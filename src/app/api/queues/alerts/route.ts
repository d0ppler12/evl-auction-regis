import { handleCallback } from "@vercel/queue";
import type { Alert } from "@/lib/alert-queue";
import { sendMatchReminder, sendSoldAlert } from "@/lib/send-alerts";

export const dynamic = "force-dynamic";

const handle = handleCallback<Alert>((alert) =>
  alert.type === "match" ? sendMatchReminder(alert) : sendSoldAlert(alert)
);

/** Sends each queued alert when it's due. Vercel makes this route private (see vercel.json). */
export const POST = (request: Request) => handle(request);
