"use client";

import { ShareCardModal } from "@/components/ShareCardModal";
import type { SoldPlayer, SummaryTeam } from "@/lib/auction-summary";
import { getSeasonLabel } from "@/lib/season-label";
import { toFileSlug } from "@/lib/share-card";
import { createSoldCard } from "@/lib/sold-card";

interface SoldCardModalProps {
  player: Pick<SoldPlayer, "full_name" | "photo_url" | "sold_price">;
  team: Pick<SummaryTeam, "name" | "logo_url" | "color_theme">;
  onClose: () => void;
}

export function SoldCardModal({ player, team, onClose }: SoldCardModalProps) {
  const { full_name, photo_url, sold_price } = player;

  return (
    <ShareCardModal
      key={`${full_name}-${team.name}-${sold_price}`}
      title="Sold card"
      alt={`${full_name}, sold to ${team.name}`}
      fileName={`sold-${toFileSlug(full_name) || "player"}.jpg`}
      createCard={async () =>
        createSoldCard({
          playerName: full_name,
          photoUrl: photo_url,
          teamName: team.name,
          teamLogoUrl: team.logo_url,
          teamColor: team.color_theme,
          price: sold_price,
          seasonLabel: await getSeasonLabel(),
        })
      }
      onClose={onClose}
    />
  );
}
