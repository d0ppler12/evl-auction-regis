"use client";

import { useEffect, useState } from "react";
import { UserPlus, Plus } from "lucide-react";
import { adminFetch } from "@/lib/admin-fetch";
import { DEFAULT_BASE_PRICE } from "@/lib/base-price";

const emptyForm = {
  full_name: "",
  phone_number: "",
  wing_building: "",
  jersey_name: "",
  jersey_size: "M",
  jersey_number: "",
  base_price: String(DEFAULT_BASE_PRICE),
  status: "approved",
};

export default function PlayerManagement() {
  const [players, setPlayers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    adminFetch<any[]>("/api/admin/players")
      .then(setPlayers)
      .catch(() => setPlayers([]))
      .finally(() => setLoading(false));
  }, []);

  const openAdd = () => {
    setEditingId(null);
    setForm(emptyForm);
    setShowForm(true);
  };

  const handleSave = async () => {
    if (!form.full_name) return alert("Name is required");
    setSaving(true);
    try {
      const payload = {
        ...form,
        jersey_number: form.jersey_number ? parseInt(form.jersey_number) : null,
        base_price: form.base_price === "" ? DEFAULT_BASE_PRICE : parseInt(form.base_price),
      };

      if (editingId) {
        const updated = await adminFetch<any>(`/api/admin/players/${editingId}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        setPlayers((prev) =>
          prev.map((p) => (p.id === editingId ? { ...p, ...(updated as any) } : p))
        );
      } else {
        const created = await adminFetch<any>("/api/admin/players", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setPlayers((prev) => [created, ...prev]);
        if (created.status === "waitlisted") {
          alert(`The season is full, so ${created.full_name} joined the waitlist.`);
        }
      }
      setShowForm(false);
    } catch (e: any) {
      alert(e.message);
    }
    setSaving(false);
  };

  const fieldClass =
    "bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-slate-900 focus:outline-none focus:border-orange-500 focus:bg-white";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
          PLAYER MANAGEMENT
        </h1>
        <button
          onClick={openAdd}
          className="bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-500 text-slate-950 font-black py-2.5 px-4 rounded-xl flex items-center gap-2 transition-all shadow-sm"
        >
          <Plus className="w-4 h-4" /> Add Player
        </button>
      </div>

      {showForm && (
        <div className="bg-white border border-amber-200 rounded-2xl p-4 sm:p-6 space-y-4 shadow-sm">
          <h3 className="text-lg font-bold text-slate-900">
            {editingId ? "Edit Player" : "Add Player"}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input
              placeholder="Full Name"
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              className={fieldClass}
            />
            <input
              placeholder="Phone"
              value={form.phone_number}
              onChange={(e) => setForm({ ...form, phone_number: e.target.value })}
              className={fieldClass}
            />
            <input
              placeholder="Wing/Building"
              value={form.wing_building}
              onChange={(e) => setForm({ ...form, wing_building: e.target.value })}
              className={fieldClass}
            />
            <input
              placeholder="Jersey Name"
              value={form.jersey_name}
              onChange={(e) => setForm({ ...form, jersey_name: e.target.value })}
              className={fieldClass}
            />
            <select
              value={form.jersey_size}
              onChange={(e) => setForm({ ...form, jersey_size: e.target.value })}
              className={fieldClass}
            >
              <option value="S">S</option>
              <option value="M">M</option>
              <option value="L">L</option>
              <option value="XL">XL</option>
              <option value="2XL">2XL</option>
              <option value="3XL">3XL</option>
              <option value="4XL">4XL</option>
              <option value="5XL">5XL</option>
            </select>
            <input
              type="number"
              placeholder="Jersey Number"
              value={form.jersey_number}
              onChange={(e) => setForm({ ...form, jersey_number: e.target.value })}
              className={fieldClass}
            />
            <input
              type="number"
              placeholder="Base Price"
              value={form.base_price}
              onChange={(e) => setForm({ ...form, base_price: e.target.value })}
              className={fieldClass}
            />
          </div>
          <div className="flex gap-3">
            <button
              onClick={handleSave}
              disabled={saving}
              className="bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-500 text-slate-950 font-black py-2 px-6 rounded-xl"
            >
              {saving ? "Saving..." : "Save Player"}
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
        <div className="p-12 text-center text-slate-500">Loading players...</div>
      ) : players.length === 0 && !showForm ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center shadow-sm">
          <UserPlus className="w-16 h-16 text-slate-300 mx-auto mb-4" />
          <h3 className="text-xl font-bold text-slate-900 mb-2">
            Player Directory Empty
          </h3>
          <p className="text-slate-600">
            Add players manually or review registrations.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {players.map((p) => (
            <div
              key={p.id}
              className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm hover:border-orange-300 transition-colors"
            >
              <div className="flex justify-between items-start mb-2 gap-2">
                <div>
                  <h3 className="font-bold text-slate-900">{p.full_name}</h3>
                  <p className="text-xs text-slate-500">#{p.jersey_number || "—"}</p>
                </div>
                {p.confirmed_season && (
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                    {p.confirmed_season} {p.status === "waitlisted" ? "Waitlist" : "Confirmed"}
                  </span>
                )}
              </div>
              {p.auction_status === "sold" ? (
                <p className="text-xs font-bold text-emerald-700 uppercase">
                  SOLD TO {p.teams?.name || "TEAM"} · {p.sold_price?.toLocaleString()} pts
                </p>
              ) : (
                <p className="text-xs text-slate-500 font-semibold uppercase">
                  {p.status} · {p.base_price?.toLocaleString()} pts
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
