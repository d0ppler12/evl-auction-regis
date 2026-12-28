"use client";

import { useEffect, useState } from "react";
import { Users, Gavel, CalendarDays, ClipboardList, Settings } from "lucide-react";
import Link from "next/link";
import { adminFetch } from "@/lib/admin-fetch";

export default function AdminOverview() {
  const [stats, setStats] = useState({
    totalTeams: 0,
    playersRegistered: 0,
    soldPlayers: 0,
    upcomingMatches: 0,
  });

  useEffect(() => {
    adminFetch<typeof stats>("/api/admin/stats")
      .then(setStats)
      .catch(() => {});
  }, []);

  const statCards = [
    {
      label: "Total Teams",
      value: String(stats.totalTeams),
      icon: Users,
      color: "text-orange-600",
      bg: "bg-orange-50 border border-orange-200",
    },
    {
      label: "Players Registered",
      value: String(stats.playersRegistered),
      icon: ClipboardList,
      color: "text-emerald-600",
      bg: "bg-emerald-50 border border-emerald-200",
    },
    {
      label: "Sold Players",
      value: String(stats.soldPlayers),
      icon: Gavel,
      color: "text-amber-600",
      bg: "bg-amber-50 border border-amber-200",
    },
    {
      label: "Upcoming Matches",
      value: String(stats.upcomingMatches),
      icon: CalendarDays,
      color: "text-orange-600",
      bg: "bg-orange-50 border border-orange-200",
    },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
        DASHBOARD OVERVIEW
      </h1>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
        {statCards.map((stat, idx) => {
          const Icon = stat.icon;
          return (
            <div
              key={idx}
              className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 shadow-sm"
            >
              <div className="flex h-full flex-col-reverse justify-end gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="text-xs sm:text-sm font-bold text-slate-500 uppercase tracking-wide sm:tracking-widest mb-1">
                    {stat.label}
                  </p>
                  <p className="text-3xl sm:text-4xl font-black text-slate-900 font-mono">
                    {stat.value}
                  </p>
                </div>
                <div className={`self-start p-2 sm:p-3 rounded-xl ${stat.bg}`}>
                  <Icon className={`w-6 h-6 ${stat.color}`} />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <h2 className="text-xl font-bold text-slate-900 mt-8 sm:mt-12 mb-4">Quick Actions</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
        <Link
          href="/admin/dashboard/registrations"
          className="bg-white border border-emerald-200 rounded-2xl p-4 sm:p-6 hover:border-emerald-400 hover:shadow-md transition-all group shadow-sm"
        >
          <ClipboardList className="w-8 h-8 text-emerald-600 mb-2 sm:mb-4 group-hover:scale-110 transition-transform" />
          <h3 className="text-lg font-bold text-slate-900 mb-2">Review Registrations</h3>
          <p className="text-sm text-slate-600">
            Approve new player registrations or remove mistaken ones.
          </p>
        </Link>
        <Link
          href="/admin/dashboard/matches"
          className="bg-white border border-amber-200 rounded-2xl p-4 sm:p-6 hover:border-orange-400 hover:shadow-md transition-all group shadow-sm"
        >
          <CalendarDays className="w-8 h-8 text-orange-600 mb-2 sm:mb-4 group-hover:scale-110 transition-transform" />
          <h3 className="text-lg font-bold text-slate-900 mb-2">Update Matches</h3>
          <p className="text-sm text-slate-600">
            Record scores and update points table standings.
          </p>
        </Link>
        <Link
          href="/admin/dashboard/auction"
          className="bg-white border border-amber-200 rounded-2xl p-4 sm:p-6 hover:border-amber-400 hover:shadow-md transition-all group shadow-sm"
        >
          <Gavel className="w-8 h-8 text-amber-500 mb-2 sm:mb-4 group-hover:scale-110 transition-transform" />
          <h3 className="text-lg font-bold text-slate-900 mb-2">Auction Control Room</h3>
          <p className="text-sm text-slate-600">
            Manage live bidding, player queue, and team purses.
          </p>
        </Link>
        <Link
          href="/admin/dashboard/settings"
          className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 hover:border-orange-300 hover:shadow-md transition-all group shadow-sm"
        >
          <Settings className="w-8 h-8 text-slate-600 mb-2 sm:mb-4 group-hover:scale-110 transition-transform" />
          <h3 className="text-lg font-bold text-slate-900 mb-2">Season &amp; Rollover</h3>
          <p className="text-sm text-slate-600">
            Toggle registration, edit season title, or archive season history.
          </p>
        </Link>
      </div>
    </div>
  );
}
