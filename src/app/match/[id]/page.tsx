import type { Metadata } from "next";
import { notFound } from "next/navigation";
import MatchView from "@/components/match/MatchView";
import Navbar from "@/components/navbar";
import { getMatchLabel, loadMatch, loadMatchHistory } from "@/lib/match-page";
import { getMatchPreview } from "@/lib/match-preview";
import { SITE_URL } from "@/lib/site-url";

type Props = { params: { id: string } };

// Built on the first visit and then served from Vercel's cache until a score or fixture changes.
export const dynamic = "force-static";

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const match = await loadMatch(params.id);
  if (!match) return { title: "Match not found | Eternia Volleyball League" };

  const { title, description, version } = getMatchPreview(match);
  const url = `/match/${match.id}`;
  const image = {
    url: `${url}/preview.jpg?v=${encodeURIComponent(version)}`,
    width: 1200,
    height: 630,
    alt: title,
    type: "image/jpeg",
  };
  return {
    metadataBase: new URL(SITE_URL),
    title: `${title} | Eternia Volleyball League`,
    description,
    openGraph: { title, description, url, siteName: "Eternia Volleyball League", images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

export default async function MatchPage({ params }: Props) {
  const match = await loadMatch(params.id);
  if (!match) notFound();

  return (
    <div className="min-h-screen pb-24 font-sans selection:bg-amber-300 bg-[#FFFBF5] text-slate-900">
      <Navbar />
      <MatchView
        key={match.id}
        initialMatch={match}
        label={getMatchLabel(match)}
        history={await loadMatchHistory(match)}
      />
    </div>
  );
}
