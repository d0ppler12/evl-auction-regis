"use client";

import { useEffect, useState } from "react";
import { adminFetch } from "@/lib/admin-fetch";
import { ClipboardList, Search, CheckCircle, UserMinus, Edit, Shield, User, Download, ArrowLeft } from "lucide-react";
import EditablePhoto from "@/components/players/EditablePhoto";
import { toPhotoThumbUrl } from "@/lib/photo-thumb";
import { downloadJerseyList, selectJerseyPlayers } from "@/lib/jersey-export";

/** Without a confirmed season the player has no entry this season, whatever their old status says. */
function entryStatus(player: any): string {
  if (!player.confirmed_season) return "not registered";
  return ["approved", "rejected", "waitlisted"].includes(player.status) ? player.status : "pending";
}

/** Same order as the server uses to give out free places. */
function byRegistrationTime(a: any, b: any): number {
  return (
    Date.parse(a.season_registered_at) - Date.parse(b.season_registered_at) ||
    Date.parse(a.created_at) - Date.parse(b.created_at)
  );
}

export default function RegistrationsManagement() {
  const [players, setPlayers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("pending");
  const [seasonLabel, setSeasonLabel] = useState("EVL 4.0");
  const [registrationLimit, setRegistrationLimit] = useState<number | null>(null);
  const [selectedPlayer, setSelectedPlayer] = useState<any>(null);
  const [editData, setEditData] = useState<any>({});
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    fetchPlayers();
    // Not the public settings, which can be a few minutes old after the limit changes.
    adminFetch<any>("/api/admin/settings")
      .then(({ settings }) => {
        setSeasonLabel(settings.current_season_label);
        setRegistrationLimit(settings.registration_limit);
      })
      .catch(() => {});
  }, []);

  const fetchPlayers = async () => {
    setLoading(true);
    try {
      const data = await adminFetch<any[]>("/api/admin/players");
      setPlayers(data);
    } catch {
      setPlayers([]);
    }
    setLoading(false);
  };

  const handleApprove = async (id: string) => {
    try {
      const saved = await adminFetch<any>(`/api/admin/players/${id}/approve`, { method: "POST" });
      setPlayers(players.map((p) => (p.id === id ? { ...p, ...saved } : p)));
      if (selectedPlayer?.id === id) {
        setSelectedPlayer({ ...selectedPlayer, ...saved });
        setEditData(saved);
      }
      if (saved.status === "waitlisted") {
        alert(`${seasonLabel} is full, so ${saved.full_name} joined the waitlist.`);
      }
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handleRemoveFromSeason = async (player: any) => {
    if (
      !confirm(
        `Remove ${player.full_name} from ${seasonLabel}?\n\n` +
          "Their account and past seasons stay. Their profile will say they are not registered this season."
      )
    )
      return;
    const id = player.id;
    try {
      const { player: saved, movedUp } = await adminFetch<any>(
        `/api/admin/players/${id}/remove-from-season`,
        { method: "POST" }
      );
      if (selectedPlayer?.id === id) {
        setSelectedPlayer({ ...selectedPlayer, ...saved });
        setEditData(saved);
      }
      if (movedUp.length > 0) {
        setPlayers(await adminFetch<any[]>("/api/admin/players"));
        alert(`Moved up from the waitlist: ${movedUp.map((p: any) => p.full_name).join(", ")}`);
      } else {
        setPlayers(players.map((p) => (p.id === id ? { ...p, ...saved } : p)));
      }
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handleSaveEdit = async () => {
    if (!selectedPlayer) return;
    const editable = [
      "full_name",
      "phone_number",
      "wing_building",
      "jersey_name",
      "jersey_size",
      "jersey_number",
      "gender",
      "volleyball_experience",
    ] as const;
    const updates: Record<string, unknown> = {};
    for (const key of editable) {
      if (editData[key] !== undefined) updates[key] = editData[key];
    }
    try {
      const saved = await adminFetch<any>(`/api/admin/players/${selectedPlayer.id}`, {
        method: "PUT",
        body: JSON.stringify(updates),
      });
      setPlayers(players.map((p) => (p.id === selectedPlayer.id ? { ...p, ...saved } : p)));
      setSelectedPlayer({ ...selectedPlayer, ...saved });
      setEditData(saved);
      alert("Changes saved!");
    } catch (e: any) {
      alert(e.message);
    }
  };

  /** The admin may have opened another player while the photo was saving. */
  const handlePhotoSaved = (id: string, photo_url: string) => {
    setPlayers((prev) => prev.map((p) => (p.id === id ? { ...p, photo_url } : p)));
    setSelectedPlayer((prev: any) => (prev?.id === id ? { ...prev, photo_url } : prev));
  };

  const handleDownload = async () => {
    setExporting(true);
    try {
      // Reload first, so an order never goes out with sizes changed since the page opened.
      const latest = await adminFetch<any[]>("/api/admin/players");
      setPlayers(latest);
      const jerseyPlayers = selectJerseyPlayers(latest, seasonLabel);
      if (jerseyPlayers.length === 0) {
        alert(`No ${seasonLabel} registrations to download yet.`);
      } else {
        await downloadJerseyList(jerseyPlayers, seasonLabel);
      }
    } catch (e: any) {
      alert(e.message);
    }
    setExporting(false);
  };

  const filteredPlayers = players.filter((p) => {
    const q = searchTerm.toLowerCase();
    const matchesSearch =
      p.full_name?.toLowerCase().includes(q) ||
      p.phone_number?.includes(searchTerm) ||
      p.email?.toLowerCase().includes(q);
    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "confirmed" && p.confirmed_season === seasonLabel) ||
      entryStatus(p) === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const waitlist = players.filter((p) => entryStatus(p) === "waitlisted").sort(byRegistrationTime);
  const placesTaken = players.filter(
    (p) => p.team_id || ["approved", "pending"].includes(entryStatus(p))
  ).length;
  if (statusFilter === "waitlisted") filteredPlayers.sort(byRegistrationTime);

  /** Waitlisted players also show their place in line. */
  const statusLabel = (player: any) => {
    const status = entryStatus(player);
    return status === "waitlisted"
      ? `Waitlist #${waitlist.findIndex((p) => p.id === player.id) + 1}`
      : status;
  };

  const getStatusColor = (status: string) => {
    if (status === "approved") return "bg-emerald-50 text-emerald-700 border-emerald-200";
    if (status === "rejected") return "bg-rose-50 text-rose-700 border-rose-200";
    if (status === "waitlisted") return "bg-sky-50 text-sky-800 border-sky-200";
    if (status === "pending") return "bg-amber-50 text-amber-800 border-amber-200";
    return "bg-slate-100 text-slate-600 border-slate-200";
  };

  const inputClass =
    "w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-900 text-sm focus:border-orange-500 focus:bg-white outline-none";

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight flex items-center gap-3">
          <ClipboardList className="w-7 h-7 sm:w-8 sm:h-8 shrink-0 text-orange-600" />
          REGISTRATION REVIEW
        </h1>

        <div className="flex flex-wrap gap-3 w-full md:w-auto">
          <div className="relative w-full sm:w-auto sm:flex-1 sm:min-w-[12rem] md:w-64">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search name, email or phone..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-white border border-slate-200 rounded-xl pl-10 pr-4 py-2 text-sm text-slate-900 focus:outline-none focus:border-orange-500 shadow-sm"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full sm:w-auto bg-white border border-slate-200 rounded-xl px-4 py-2 text-sm text-slate-900 focus:outline-none focus:border-orange-500 shadow-sm"
          >
            <option value="pending">Pending Approval</option>
            <option value="confirmed">{seasonLabel} Entries (All)</option>
            <option value="approved">Approved</option>
            <option value="waitlisted">Waitlist ({waitlist.length})</option>
            <option value="not registered">Not Registered</option>
            <option value="all">All Players</option>
          </select>
          <button
            onClick={handleDownload}
            disabled={exporting || loading}
            className="w-full sm:w-auto bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-500 text-slate-950 text-sm font-black py-2 px-4 rounded-xl flex items-center justify-center gap-2 transition-all shadow-sm disabled:opacity-60"
          >
            <Download className="w-4 h-4" /> {exporting ? "Preparing..." : "Download jersey list"}
          </button>
        </div>
      </div>

      {!loading && registrationLimit !== null && (
        <p className="text-sm font-bold text-slate-700">
          {placesTaken} of {registrationLimit} places taken for {seasonLabel} · {waitlist.length} on
          the waitlist
        </p>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          {loading ? (
            <div className="p-12 text-center text-slate-500">Loading registrations...</div>
          ) : filteredPlayers.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center shadow-sm">
              <p className="text-slate-500">No players found matching your filters.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {filteredPlayers.map((player) => (
                <div
                  key={player.id}
                  onClick={() => {
                    setSelectedPlayer(player);
                    setEditData(player);
                  }}
                  className={`bg-white border rounded-2xl p-4 sm:p-5 cursor-pointer transition-all shadow-sm ${
                    selectedPlayer?.id === player.id
                      ? "border-orange-500 ring-2 ring-orange-500/20"
                      : "border-slate-200 hover:border-amber-300"
                  }`}
                >
                  <div className="flex justify-between items-start mb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-amber-50 rounded-full flex items-center justify-center overflow-hidden border border-amber-200 shrink-0">
                        {player.photo_url && player.photo_url !== "placeholder" ? (
                          <img
                            src={toPhotoThumbUrl(player.photo_url)}
                            loading="lazy"
                            alt={player.full_name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <User className="w-5 h-5 text-orange-400" />
                        )}
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-900 leading-tight">{player.full_name}</h3>
                        <p className="text-xs text-slate-500">{player.phone_number}</p>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {player.previous_team_id && (
                            <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[9px] font-black uppercase">
                              Returning
                            </span>
                          )}
                          {player.confirmed_season && (
                            <span className="px-2 py-0.5 rounded bg-orange-100 text-orange-800 text-[9px] font-black uppercase">
                              {player.confirmed_season}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded text-[10px] font-bold uppercase border ${getStatusColor(
                        entryStatus(player)
                      )}`}
                    >
                      {statusLabel(player)}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-x-2 gap-y-3 text-xs text-slate-700 mt-4 border-t border-slate-100 pt-3">
                    <div>
                      <span className="text-slate-400 block text-[10px] font-bold">BUILDING</span>{" "}
                      {player.wing_building || "—"}
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px] font-bold">GENDER</span>{" "}
                      {player.gender || "—"}
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px] font-bold">EXPERIENCE</span>{" "}
                      {player.volleyball_experience === "Playing for the first time"
                        ? "First time"
                        : player.volleyball_experience || "—"}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* On phones and tablets the selected player opens full screen, over the list. */}
        <div
          className={
            selectedPlayer
              ? "fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-white lg:static lg:z-auto lg:overflow-visible lg:bg-transparent lg:col-span-1"
              : "hidden lg:block lg:col-span-1"
          }
        >
          {selectedPlayer ? (
            <div className="bg-white max-w-xl mx-auto px-4 lg:max-w-none lg:border lg:border-slate-200 lg:rounded-2xl lg:p-6 lg:sticky lg:top-8 lg:shadow-sm">
              <div className="sticky top-0 z-10 flex justify-between items-center gap-2 py-3 mb-4 border-b border-slate-100 bg-white lg:static lg:p-0 lg:mb-6 lg:border-0">
                <button
                  type="button"
                  onClick={() => setSelectedPlayer(null)}
                  aria-label="Back to the list"
                  className="lg:hidden p-2.5 -ml-2.5 rounded-xl text-slate-700 hover:bg-slate-100"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <h2 className="mr-auto text-lg font-black text-slate-900 uppercase tracking-widest">
                  Player Profile
                </h2>
                <span
                  className={`px-3 py-1 rounded text-xs font-bold uppercase border ${getStatusColor(
                    entryStatus(selectedPlayer)
                  )}`}
                >
                  {statusLabel(selectedPlayer)}
                </span>
              </div>
              <div className="flex flex-col items-center mb-6 border-b border-slate-100 pb-6">
                <div className="mb-3">
                  <EditablePhoto
                    key={selectedPlayer.id}
                    photoUrl={selectedPlayer.photo_url}
                    name={selectedPlayer.full_name}
                    saveUrl={`/api/admin/players/${selectedPlayer.id}/photo`}
                    frameClassName="w-24 h-24 border-orange-400"
                    onSaved={(photoUrl) => handlePhotoSaved(selectedPlayer.id, photoUrl)}
                  />
                </div>
                <h3 className="text-xl font-bold text-slate-900 text-center leading-tight">
                  {selectedPlayer.full_name}
                </h3>
              </div>

              <div className="space-y-4 mb-6 lg:mb-8">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={editData.full_name || ""}
                    onChange={(e) => setEditData({ ...editData, full_name: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                    Phone
                  </label>
                  <input
                    type="text"
                    value={editData.phone_number || ""}
                    onChange={(e) => setEditData({ ...editData, phone_number: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                    Wing / Building
                  </label>
                  <input
                    type="text"
                    value={editData.wing_building || ""}
                    onChange={(e) => setEditData({ ...editData, wing_building: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                      Gender
                    </label>
                    <select
                      value={editData.gender || "Male"}
                      onChange={(e) => setEditData({ ...editData, gender: e.target.value })}
                      className={inputClass}
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                      Experience
                    </label>
                    <select
                      value={editData.volleyball_experience || "Played prior"}
                      onChange={(e) =>
                        setEditData({ ...editData, volleyball_experience: e.target.value })
                      }
                      className={inputClass}
                    >
                      <option value="Played prior">Played prior</option>
                      <option value="Playing for the first time">First time</option>
                    </select>
                  </div>
                </div>

                <div className="border-t border-slate-100 my-4 pt-4">
                  <h3 className="text-xs font-bold text-slate-900 mb-3">JERSEY DETAILS</h3>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                        Jersey Name
                      </label>
                      <input
                        type="text"
                        value={editData.jersey_name || ""}
                        onChange={(e) => setEditData({ ...editData, jersey_name: e.target.value })}
                        className={inputClass}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                          Size
                        </label>
                        <select
                          value={editData.jersey_size || ""}
                          onChange={(e) => setEditData({ ...editData, jersey_size: e.target.value })}
                          className={inputClass}
                        >
                          <option value="S">Small</option>
                          <option value="M">Medium</option>
                          <option value="L">Large</option>
                          <option value="XL">X-Large</option>
                          <option value="2XL">2XL</option>
                          <option value="3XL">3XL</option>
                          <option value="4XL">4XL</option>
                          <option value="5XL">5XL</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                          Number
                        </label>
                        <input
                          type="number"
                          value={editData.jersey_number || ""}
                          onChange={(e) =>
                            setEditData({ ...editData, jersey_number: parseInt(e.target.value) })
                          }
                          className={inputClass}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="sticky bottom-0 -mx-4 px-4 py-3 border-t border-slate-200 bg-white lg:static lg:m-0 lg:p-0 lg:border-0">
                <div className="flex gap-2 mb-3 lg:mb-4">
                  <button
                    onClick={handleSaveEdit}
                    className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 font-bold py-2.5 rounded-lg text-sm flex items-center justify-center gap-2 transition-all"
                  >
                    <Edit className="w-4 h-4" /> Save Edits
                  </button>
                </div>

                <div className="space-y-2 lg:pt-4 lg:border-t border-slate-100">
                  {entryStatus(selectedPlayer) === "waitlisted" && (
                    <p className="rounded-xl bg-sky-50 border border-sky-200 px-4 py-3 text-xs text-sky-900">
                      Moves up automatically when a place frees up. To make more places, raise the
                      player limit in Settings.
                    </p>
                  )}
                  {!["approved", "waitlisted"].includes(entryStatus(selectedPlayer)) && (
                    <button
                      onClick={() => handleApprove(selectedPlayer.id)}
                      className="w-full bg-emerald-500 hover:bg-emerald-600 text-white font-bold py-3 rounded-xl text-sm flex items-center justify-center gap-2 transition-all"
                    >
                      <CheckCircle className="w-4 h-4" />{" "}
                      {selectedPlayer.confirmed_season ? "Approve" : `Add to ${seasonLabel}`}
                    </button>
                  )}
                  {selectedPlayer.confirmed_season && (
                    <button
                      onClick={() => handleRemoveFromSeason(selectedPlayer)}
                      className="w-full bg-rose-500 hover:bg-rose-600 text-white font-bold py-3 rounded-xl text-sm flex items-center justify-center gap-2 transition-all"
                    >
                      <UserMinus className="w-4 h-4" /> Remove from this season
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center sticky top-8 shadow-sm">
              <Shield className="w-12 h-12 text-slate-300 mx-auto mb-4" />
              <p className="text-slate-500 text-sm">
                Select a player from the list to review their registration.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
