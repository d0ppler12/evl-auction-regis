import { handleCallback } from "@vercel/queue";
import type { Alert, MatchVideoSearch } from "@/lib/alert-queue";
import { saveMatchVideos } from "@/lib/match-video";
import { sendAfterNextAlert, sendMatchReminder, sendSoldAlert } from "@/lib/send-alerts";

export const dynamic = "force-dynamic";

const handle = handleCallback<Alert | MatchVideoSearch>((alert) => {
  switch (alert.type) {
    case "match":
      return sendMatchReminder(alert);
    case "completed":
      return sendAfterNextAlert(alert);
    case "sold":
      return sendSoldAlert(alert);
    case "video":
      return saveMatchVideos();
  }
});

/** Sends each queued alert when it's due. Vercel makes this route private (see vercel.json). */
export const POST = (request: Request) => handle(request);
