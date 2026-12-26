import type { Metadata } from "next";
import ScorerView from "@/components/live/ScorerView";

// The address is the volunteer's key to the match, so keep it out of search and other sites' logs.
export const metadata: Metadata = {
  title: "Match scorer | Eternia Volleyball League",
  description: "Keep the score for this match.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function ScorerPage({ params }: { params: { token: string } }) {
  return <ScorerView token={params.token} />;
}
