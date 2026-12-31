"use client";

import { useEffect, useState } from "react";
import { Users, Plus } from "lucide-react";
import { adminFetch } from "@/lib/admin-fetch";

const emptyForm = {
  name: "",
  owner_name: "",
  is_playing_owner: false,
  total_purse: "100000",
  purse_remaining: "100000",
  color_theme: "",
  logo_url: "",
  group_name: "A",
};

export default function TeamsManagement() {
  const [teams, setTeams] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  useEffect(() => {
    adminFetch<any[]>("/api/admin/teams")
      .then(setTeams)
      .catch(() => setTeams([]))
      .finally(() => setLoading(false));
  }, []);

  const openAdd = () => {
    setEditingId(null);
    setForm(emptyForm);
    setLogoFile(null);
    setShowForm(true);
  };

  const openEdit = (team: any) => {
    setEditingId(team.id);
    setForm({
      name: team.name || "",
      owner_name: team.owner_name || "",
      is_playing_owner: !!team.is_playing_owner,
      total_purse: String(team.total_purse || 100000),
      purse_remaining: String(team.purse_remaining ?? team.total_purse ?? 100000),
      color_theme: team.color_theme || "",
      logo_url: team.logo_url || "",
      group_name: team.group_name || "A",
    });
    setLogoFile(null);
    setShowForm(true);
  };

  const handleSave = async () => {
    if (!form.name || !form.owner_name) return alert("Name and owner are required");
    setSaving(true);
    try {
      let team: any;
      const payload = {
        name: form.name,
        owner_name: form.owner_name,
        is_playing_owner: form.is_playing_owner,
        total_purse: parseInt(form.total_purse),
        purse_remaining: parseInt(form.purse_remaining),
        color_theme: form.color_theme || null,
        logo_url: form.logo_url || null,
        group_name: form.group_name,
      };

      if (editingId) {
        team = await adminFetch<any>(`/api/admin/teams/${editingId}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        setTeams((prev) =>
          prev.map((t) =>
            t.id === editingId ? { ...t, ...(team as any), players: t.players } : t
          )
        );
      } else {
        team = await adminFetch<any>("/api/admin/teams", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setTeams((prev) => [{ ...(team as any), players: [] }, ...prev]);
      }

      if (logoFile && team?.id) {
        const fd = new FormData();
        fd.append("logo", logoFile);
        const updated = await adminFetch<any>(`/api/admin/teams/${team.id}/logo`, {
          method: "POST",
          body: fd,
        });
        setTeams((prev) =>
          prev.map((t) =>
            t.id === team.id ? { ...t, logo_url: updated?.logo_url ?? t.logo_url } : t
          )
        );
      }

      setShowForm(false);
    } catch (e: any) {
      alert(e.message);
    }
    setSaving(false);
  };

  const handleTogglePlaying = async (team: any) => {
    const playing = !team.playing_this_season;
    setTogglingId(team.id);
    try {
      await adminFetch(`/api/admin/teams/${team.id}`, {
        method: "PUT",
        body: JSON.stringify({ playing_this_season: playing }),
      });
      setTeams((prev) =>
        prev.map((t) => (t.id === team.id ? { ...t, playing_this_season: playing } : t))
      );
    } catch (e: any) {
      alert(e.message);
    }
    setTogglingId(null);
  };

  const handleReleasePlayer = async (teamId: string, playerId: string) => {
    if (
      !confirm(
        "Are you sure you want to release this player? Their sold price will be refunded to the team and they will return to the auction pool."
      )
    )
      return;
    try {
      await adminFetch(`/api/admin/auction`, {
        method: "POST",
        body: JSON.stringify({
          action: "release_player",
          player_id: playerId,
          team_id: teamId,
        }),
      });
      setTeams((prev) =>
        prev.map((t) => {
          if (t.id !== teamId) return t;
          const releasedPlayer = t.players?.find((p: any) => p.id === playerId);
          const refund = releasedPlayer?.sold_price || 0;
          return {
            ...t,
            purse_remaining: (t.purse_remaining || 0) + refund,
            players: (t.players || []).filter((p: any) => p.id !== playerId),
          };
        })
      );
    } catch (e: any) {
      alert(e.message);
    }
  };

  const fieldClass =
    "bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-slate-900 focus:outline-none focus:border-orange-500 focus:bg-white";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            TEAM MANAGEMENT
          </h1>
          {teams.length > 0 && (
            <p className="text-sm font-semibold text-slate-600">
              {teams.filter((t) => t.playing_this_season).length} of {teams.length} teams playing
              this season
            </p>
          )}
        </div>
        <button
          onClick={openAdd}
          className="bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-500 text-slate-950 font-black py-2.5 px-4 rounded-xl flex items-center gap-2 transition-all shadow-sm"
        >
          <Plus className="w-4 h-4" /> Add Team
        </button>
      </div>

      {showForm && (
        <div className="bg-white border border-amber-200 rounded-2xl p-4 sm:p-6 space-y-4 shadow-sm">
          <h3 className="text-lg font-bold text-slate-900">
            {editingId ? "Edit Team" : "Add Team"}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input
              placeholder="Team Name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className={fieldClass}
            />
            <input
              placeholder="Owner Name"
              value={form.owner_name}
              onChange={(e) => setForm({ ...form, owner_name: e.target.value })}
              className={fieldClass}
            />
            <input
              type="number"
              placeholder="Total Purse"
              value={form.total_purse}
              onChange={(e) => setForm({ ...form, total_purse: e.target.value })}
              className={fieldClass}
            />
            <input
              type="number"
              placeholder="Purse Remaining"
              value={form.purse_remaining}
              onChange={(e) => setForm({ ...form, purse_remaining: e.target.value })}
              className={fieldClass}
            />
            <input
              placeholder="Color Theme (hex)"
              value={form.color_theme}
              onChange={(e) => setForm({ ...form, color_theme: e.target.value })}
              className={fieldClass}
            />
            <select
              value={form.group_name}
              onChange={(e) => setForm({ ...form, group_name: e.target.value })}
              className={fieldClass}
            >
              <option value="A">Group A</option>
              <option value="B">Group B</option>
            </select>
            <label className="flex items-center gap-2 text-slate-800 text-sm font-semibold col-span-full">
              <input
                type="checkbox"
                checked={form.is_playing_owner}
                onChange={(e) => setForm({ ...form, is_playing_owner: e.target.checked })}
              />
              Playing Owner
            </label>
            <div className="col-span-full">
              <label className="block text-xs font-bold text-slate-600 uppercase mb-2">
                Team Logo
              </label>
              <div className="space-y-3">
                <input
                  placeholder="Logo URL (e.g., https://example.com/logo.png)"
                  value={form.logo_url}
                  onChange={(e) => setForm({ ...form, logo_url: e.target.value })}
                  className={`w-full ${fieldClass}`}
                />
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <span className="text-[10px] font-bold text-slate-500 uppercase">
                    Or upload logo file:
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setLogoFile(e.target.files?.[0] || null)}
                    className="min-w-0 max-w-full text-sm text-slate-700"
                  />
                </div>
              </div>
            </div>
          </div>
          <div className="flex gap-3">
            <button
              onClick={handleSave}
              disabled={saving}
              className="bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-500 text-slate-950 font-black py-2 px-6 rounded-xl"
            >
              {saving ? "Saving..." : "Save Team"}
            </button>
            <button
              onClick={() => setShowForm(false)}
              className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold py-2 px-6 rounded-xl border border-slate-200"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="p-12 text-center text-slate-500">Loading teams...</div>
      ) : teams.length === 0 && !showForm ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center shadow-sm">
          <Users className="w-16 h-16 text-slate-300 mx-auto mb-4" />
          <h3 className="text-xl font-bold text-slate-900 mb-2">No Teams Found</h3>
          <p className="text-slate-600">
            Add teams to start managing their squads and budgets.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {teams.map((team) => (
            <div
              key={team.id}
              className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm hover:border-orange-300 transition-colors"
            >
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  {team.logo_url ? (
                    <img
                      src={team.logo_url}
                      alt={team.name}
                      className="w-12 h-12 rounded-xl object-cover border border-slate-200"
                    />
                  ) : (
                    <div className="w-12 h-12 bg-amber-50 border border-amber-200 rounded-xl flex items-center justify-center text-orange-700 font-black">
                      {team.name?.charAt(0)}
                    </div>
                  )}
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-slate-900">{team.name}</h3>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-orange-700 border border-amber-200">
                        Grp {team.group_name || "A"}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 font-medium">{team.owner_name}</p>
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-between gap-3 mb-4">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900">Playing this season</p>
                  {!team.playing_this_season && (
                    <p className="text-xs text-slate-600">Shown only in past seasons</p>
                  )}
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={team.playing_this_season}
                  aria-label={`${team.name} is playing this season`}
                  disabled={togglingId === team.id}
                  onClick={() => handleTogglePlaying(team)}
                  className={`shrink-0 min-h-11 min-w-16 px-4 rounded-xl text-xs font-black uppercase tracking-wider transition-all disabled:opacity-50 ${
                    team.playing_this_season
                      ? "bg-emerald-700 text-white shadow-sm"
                      : "bg-slate-200 text-slate-700"
                  }`}
                >
                  {team.playing_this_season ? "ON" : "OFF"}
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2 text-sm mb-4">
                <div className="bg-emerald-50/70 border border-emerald-200 rounded-lg p-2.5">
                  <p className="text-[10px] text-slate-500 font-bold uppercase">
                    Purse Left
                  </p>
                  <p className="font-mono font-bold text-emerald-700">
                    {team.purse_remaining?.toLocaleString()} pts
                  </p>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5">
                  <p className="text-[10px] text-slate-500 font-bold uppercase">Total</p>
                  <p className="font-mono font-bold text-slate-900">
                    {team.total_purse?.toLocaleString()} pts
                  </p>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-4">
                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-3">
                  Roster ({team.players?.length || 0})
                </p>
                {team.players && team.players.length > 0 ? (
                  <div className="space-y-2 max-h-[150px] overflow-y-auto pr-1">
                    {team.players.map((p: any) => (
                      <div
                        key={p.id}
                        className="flex justify-between items-center bg-amber-50/40 p-2.5 rounded-lg border border-amber-100"
                      >
                        <div className="flex flex-col">
                          <span className="text-sm font-bold text-slate-900">
                            {p.full_name}
                          </span>
                          <span className="text-[10px] text-slate-500 uppercase">
                            Player
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-xs font-mono font-bold text-orange-700">
                            {p.sold_price?.toLocaleString()} pts
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 italic text-center py-2">
                    No players drafted yet
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
