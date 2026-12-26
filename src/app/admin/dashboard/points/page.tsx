"use client";

import { useEffect, useState } from "react";
import { Trophy, Save } from "lucide-react";
import { adminFetch } from "@/lib/admin-fetch";

const STAT_FIELDS = [
  { key: "played", label: "Played", inputClass: "bg-slate-50 border-slate-200 text-slate-900" },
  { key: "wins", label: "Wins", inputClass: "bg-emerald-50 border-emerald-200 text-emerald-700 font-bold" },
  { key: "losses", label: "Losses", inputClass: "bg-rose-50 border-rose-200 text-rose-700 font-bold" },
  { key: "sets_won", label: "Sets Won", inputClass: "bg-slate-50 border-slate-200 text-slate-900" },
  { key: "sets_lost", label: "Sets Lost", inputClass: "bg-slate-50 border-slate-200 text-slate-900" },
  { key: "points", label: "Points", inputClass: "bg-amber-50 border-amber-300 text-orange-700 font-black" },
];

export default function PointsManagement() {
  const [standings, setStandings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const data = await adminFetch<any[]>("/api/admin/standings");
      const sorted = data.sort((a, b) => (b.points || 0) - (a.points || 0));
      setStandings(sorted);
    } catch {
      setStandings([]);
    }
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const handleChange = (index: number, field: string, value: string) => {
    const newStandings = [...standings];
    newStandings[index] = {
      ...newStandings[index],
      [field]: parseInt(value) || 0,
    };
    setStandings(newStandings);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await adminFetch("/api/admin/standings", {
        method: "PUT",
        body: JSON.stringify(standings),
      });
      alert("Standings updated successfully!");
      await load();
    } catch (e: any) {
      alert(e.message);
    }
    setSaving(false);
  };

  const handleAutoCalculate = async () => {
    if (
      !confirm(
        "This will overwrite your manual changes with standings calculated from completed league matches. Knockout matches don't count. Are you sure?"
      )
    )
      return;
    setLoading(true);
    try {
      await adminFetch("/api/admin/standings", { method: "POST" });
      await load();
    } catch (e: any) {
      alert(e.message);
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap justify-between items-center gap-4">
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">MANUAL POINTS TABLE</h1>
        <div className="flex flex-wrap gap-3 w-full sm:w-auto">
          <button
            onClick={handleAutoCalculate}
            className="flex-1 sm:flex-none px-4 py-2.5 sm:py-2 bg-white hover:bg-slate-100 text-slate-800 font-bold rounded-xl text-sm whitespace-nowrap transition-colors border border-slate-200 shadow-sm"
          >
            Auto-Calculate from League Matches
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-500 text-slate-950 font-black py-2.5 sm:py-2 px-6 rounded-xl flex flex-1 sm:flex-none items-center justify-center gap-2 whitespace-nowrap transition-colors disabled:opacity-50 shadow-sm"
          >
            <Save className="w-4 h-4" />
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="p-12 text-center text-slate-500">Loading standings...</div>
      ) : standings.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center shadow-sm">
          <Trophy className="w-16 h-16 text-slate-300 mx-auto mb-4" />
          <h3 className="text-xl font-bold text-slate-900 mb-2">Standings Empty</h3>
          <p className="text-slate-600">Add teams to the database first.</p>
        </div>
      ) : (
        <div className="space-y-8">
          {["A", "B"].map((group) => (
            <div key={group} className="space-y-4">
              <h2 className="text-xl font-bold text-slate-900">GROUP {group}</h2>
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
                {/* Below lg each row is laid out as a card, so nothing scrolls sideways. */}
                <table className="block lg:table w-full text-sm">
                  <thead className="hidden lg:table-header-group">
                    <tr className="border-b border-slate-200 bg-amber-50/70 text-slate-700 uppercase text-xs font-black">
                      <th className="text-left p-4">Pos</th>
                      <th className="text-left p-4">Team</th>
                      {STAT_FIELDS.map(({ key, label }) => (
                        <th
                          key={key}
                          className={`text-center p-4 ${key === "points" ? "bg-amber-100/80 text-orange-800" : ""}`}
                        >
                          {label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="block lg:table-row-group">
                    {standings
                      .map((row, idx) => ({ ...row, originalIndex: idx }))
                      .filter((row) => (row.team?.group_name || "A") === group)
                      .map((row, groupIdx) => (
                        <tr key={row.team_id} className="grid grid-cols-3 gap-x-3 gap-y-2 p-4 lg:table-row lg:p-0 border-b border-slate-100 hover:bg-amber-50/40">
                          <td className="hidden lg:table-cell p-4 font-mono text-slate-500 font-bold">{groupIdx + 1}</td>
                          <td className="col-span-3 text-base lg:text-sm lg:p-4 font-bold text-slate-900 lg:whitespace-nowrap">
                            <span className="lg:hidden mr-2 font-mono text-slate-500">{groupIdx + 1}</span>
                            {row.team?.name || "—"}
                          </td>
                          {STAT_FIELDS.map(({ key, label, inputClass }) => (
                            <td
                              key={key}
                              className={`lg:p-2 text-center ${key === "points" ? "lg:bg-amber-50/60" : ""}`}
                            >
                              <span aria-hidden className="lg:hidden block mb-1 text-xs font-bold text-slate-500">
                                {label}
                              </span>
                              <input
                                type="number"
                                inputMode="numeric"
                                aria-label={`${label}, ${row.team?.name || "team"}`}
                                value={row[key]}
                                onChange={(e) => handleChange(row.originalIndex, key, e.target.value)}
                                className={`w-full lg:w-16 border rounded px-2 py-2 lg:py-1 text-center font-mono ${inputClass}`}
                              />
                            </td>
                          ))}
                        </tr>
                      ))}
                    {standings.filter((row) => (row.team?.group_name || "A") === group).length === 0 && (
                      <tr className="block lg:table-row">
                        <td colSpan={8} className="block lg:table-cell p-8 text-center text-slate-500 italic">
                          No teams in Group {group}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
