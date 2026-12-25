"use client";

import { useEffect, useState } from "react";
import { Download, Share2, X } from "lucide-react";
import type { SoldPlayer, SummaryTeam } from "@/lib/auction-summary";
import { fetchCached } from "@/lib/client-cache";
import { createSoldCard } from "@/lib/sold-card";

const DEFAULT_SEASON_LABEL = "EVL 4.0";

interface SoldCardModalProps {
  player: Pick<SoldPlayer, "full_name" | "photo_url" | "sold_price">;
  team: Pick<SummaryTeam, "name" | "logo_url" | "color_theme">;
  onClose: () => void;
}

async function getSeasonLabel(): Promise<string> {
  try {
    const settings = await fetchCached<{ current_season_label?: string }>(
      "/api/public/settings",
      { staleTimeMs: 120_000 }
    );
    return settings.current_season_label || DEFAULT_SEASON_LABEL;
  } catch {
    return DEFAULT_SEASON_LABEL;
  }
}

function toFileName(playerName: string): string {
  const slug = playerName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `sold-${slug || "player"}.jpg`;
}

export function SoldCardModal({ player, team, onClose }: SoldCardModalProps) {
  const [card, setCard] = useState<{ file: File; url: string } | null>(null);
  const [error, setError] = useState("");
  const { full_name, photo_url, sold_price } = player;
  const { name: teamName, logo_url, color_theme } = team;

  useEffect(() => {
    let active = true;
    let url: string | undefined;
    setCard(null);
    setError("");

    (async () => {
      try {
        const blob = await createSoldCard({
          playerName: full_name,
          photoUrl: photo_url,
          teamName,
          teamLogoUrl: logo_url,
          teamColor: color_theme,
          price: sold_price,
          seasonLabel: await getSeasonLabel(),
        });
        if (!active) return;
        url = URL.createObjectURL(blob);
        setCard({
          file: new File([blob], toFileName(full_name), { type: blob.type }),
          url,
        });
      } catch (err) {
        console.error("Sold card error:", err);
        if (active) setError("The card couldn't be created. Please close this and try again.");
      }
    })();

    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [full_name, photo_url, sold_price, teamName, logo_url, color_theme]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const canShare = Boolean(
    card && typeof navigator.canShare === "function" && navigator.canShare({ files: [card.file] })
  );

  const handleShare = async () => {
    if (!card) return;
    try {
      await navigator.share({ files: [card.file] });
    } catch (err: any) {
      if (err?.name === "AbortError") return; // closed the share menu
      console.error("Share error:", err);
      setError("Sharing didn't work. Please download the image instead.");
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Sold card for ${full_name}`}
        className="relative w-full max-w-md max-h-[95dvh] overflow-y-auto bg-white border border-amber-200 rounded-3xl shadow-2xl p-4 sm:p-5"
      >
        <div className="flex items-center justify-between gap-3 mb-3">
          <h2 className="text-xl font-black uppercase">Sold card</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="aspect-[4/5] max-h-[65dvh] mx-auto rounded-2xl overflow-hidden bg-amber-50 flex items-center justify-center">
          {card ? (
            <img
              src={card.url}
              alt={`${full_name}, sold to ${teamName}`}
              className="w-full h-full object-contain"
            />
          ) : (
            !error && (
              <span
                role="status"
                aria-label="Creating the card"
                className="w-10 h-10 rounded-full border-4 border-amber-200 border-t-orange-600 animate-spin"
              />
            )
          )}
        </div>

        {error && (
          <p role="alert" className="mt-3 text-sm font-semibold text-red-700">
            {error}
          </p>
        )}

        {card && (
          <div className="mt-4 flex gap-3">
            {canShare && (
              <button
                type="button"
                onClick={handleShare}
                className="evl-gold-btn flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-xl"
              >
                <Share2 className="w-5 h-5" /> Share
              </button>
            )}
            <a
              href={card.url}
              download={card.file.name}
              className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-xl font-black ${
                canShare
                  ? "bg-white border border-amber-300 text-slate-900 hover:bg-amber-50"
                  : "evl-gold-btn"
              }`}
            >
              <Download className="w-5 h-5" /> Download
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
