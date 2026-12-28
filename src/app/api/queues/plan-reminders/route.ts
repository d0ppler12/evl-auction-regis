import { handleCallback } from "@vercel/queue";
import { sql } from "drizzle-orm";
import { db, sentAlerts } from "@/db";
import { queueMatchReminder } from "@/lib/alert-queue";
import { loadFixtures } from "@/lib/fixtures";
import { saveMatchVideos } from "@/lib/match-video";

export const dynamic = "force-dynamic";

const handle = handleCallback(async () => {
  // Tries again for matches whose video wasn't found when they ended.
  await saveMatchVideos().catch((err) => console.error("Failed to find match videos:", err));

  if (!process.env.VAPID_PRIVATE_KEY) return;
  await Promise.all((await loadFixtures()).map(queueMatchReminder));
  await db.delete(sentAlerts).where(sql`${sentAlerts.sent_at} < now() - interval '30 days'`);
});

/** Queues the day's match reminders and finds missing match videos. Runs just after midnight in India (see vercel.json). */
export const POST = (request: Request) => handle(request);
