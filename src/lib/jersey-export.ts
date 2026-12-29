import type { Cell, SheetData } from "write-excel-file/browser";
import { JERSEY_SIZE_OPTIONS } from "@/components/register/jersey-size-chart";

export type JerseyExportPlayer = {
  full_name: string;
  jersey_name?: string | null;
  jersey_size?: string | null;
  jersey_number?: number | null;
  status?: string | null;
  confirmed_season?: string | null;
  team_id?: string | null;
  teams?: { name: string } | null;
};

const NO_TEAM = "No team yet";
const SIZE_MISSING = "Not set";

const header = (value: string): Cell => ({
  value,
  type: String,
  fontWeight: "bold",
  backgroundColor: "#fed7aa",
  align: "center",
});

/** Blank cells are shaded so missing jersey details stand out before ordering. */
const missing: Cell = { value: "", type: String, backgroundColor: "#fef08a" };

// "@" marks the cell as text, so a jersey name such as "007" keeps its zeros.
const text = (value?: string | null): Cell =>
  value?.trim() ? { value: value.trim(), type: String, format: "@" } : missing;

const count = (value: number, bold = false): Cell => ({
  value,
  type: Number,
  align: "center",
  ...(bold ? { fontWeight: "bold" as const } : {}),
});

const teamName = (p: JerseyExportPlayer) => p.teams?.name?.trim() || NO_TEAM;
const sizeOf = (p: JerseyExportPlayer) => p.jersey_size?.trim() || SIZE_MISSING;

function statusLabel(status?: string | null) {
  return status === "approved" ? "Approved" : "Pending approval";
}

/** Everyone with a place this season, so nobody rejected or waitlisted, sorted by team and then name. */
export function selectJerseyPlayers<T extends JerseyExportPlayer>(players: T[], seasonLabel: string): T[] {
  return players
    .filter(
      (p) =>
        p.team_id ||
        (p.confirmed_season === seasonLabel && p.status !== "rejected" && p.status !== "waitlisted")
    )
    .sort((a, b) => {
      const aTeam = teamName(a);
      const bTeam = teamName(b);
      if (aTeam !== bTeam) {
        if (aTeam === NO_TEAM) return 1;
        if (bTeam === NO_TEAM) return -1;
        return aTeam.localeCompare(bTeam);
      }
      return a.full_name.localeCompare(b.full_name);
    });
}

/**
 * Builds the jersey order workbook. Contact details are left out on purpose,
 * because this file gets passed on to the jersey supplier.
 */
export function buildJerseySheets(players: JerseyExportPlayer[]) {
  const order: SheetData = [
    ["No.", "Player", "Team", "Jersey name", "Size", "Jersey number", "Registration"].map(header),
    ...players.map((p, i) => [
      count(i + 1),
      text(p.full_name),
      text(teamName(p)),
      text(p.jersey_name),
      p.jersey_size?.trim()
        ? { value: p.jersey_size.trim(), type: String, align: "center" as const }
        : missing,
      p.jersey_number != null ? count(p.jersey_number) : missing,
      text(statusLabel(p.status)),
    ]),
  ];

  // Known sizes in order, then any older spelling found in the data, so no jersey goes uncounted.
  const sizes: string[] = JERSEY_SIZE_OPTIONS.map((o) => o.value);
  for (const p of players) {
    const size = sizeOf(p);
    if (size !== SIZE_MISSING && !sizes.includes(size)) sizes.push(size);
  }
  if (players.some((p) => sizeOf(p) === SIZE_MISSING)) sizes.push(SIZE_MISSING);

  const teamNames = Array.from(new Set(players.map(teamName)));
  const totalsRow = (label: string, group: JerseyExportPlayer[], bold = false) => [
    { value: label, type: String, ...(bold ? { fontWeight: "bold" as const } : {}) },
    ...sizes.map((size) => count(group.filter((p) => sizeOf(p) === size).length, bold)),
    count(group.length, true),
  ];
  const totals: SheetData = [
    ["Team", ...sizes, "Total"].map(header),
    ...teamNames.map((name) => totalsRow(name, players.filter((p) => teamName(p) === name))),
    totalsRow("All players", players, true),
  ];

  return [
    {
      sheet: "Jersey order",
      data: order,
      columns: [6, 28, 24, 22, 8, 15, 18].map((width) => ({ width })),
      stickyRowsCount: 1,
      orientation: "landscape" as const,
    },
    {
      sheet: "Size totals",
      data: totals,
      columns: [{ width: 24 }, ...sizes.map(() => ({ width: 9 })), { width: 9 }],
      stickyRowsCount: 1,
      orientation: "landscape" as const,
    },
  ];
}

/** Creates the Excel file in the browser and starts the download. */
export async function downloadJerseyList(players: JerseyExportPlayer[], seasonLabel: string) {
  const { default: writeExcelFile } = await import("write-excel-file/browser");
  const fileName = `${seasonLabel} jersey list.xlsx`.replace(/[\\/:*?"<>|]/g, "-");
  await writeExcelFile(buildJerseySheets(players), { fontFamily: "Calibri", fontSize: 11 }).toFile(fileName);
}
