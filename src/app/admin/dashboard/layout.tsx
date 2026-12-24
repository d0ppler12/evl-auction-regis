"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  UserPlus,
  CalendarDays,
  Trophy,
  LogOut,
  Radio,
  Gavel,
  Settings,
  ClipboardList,
} from "lucide-react";

export default function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();

  const handleLogout = async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    router.push("/admin/login");
  };

  const menuItems = [
    { name: "Overview", icon: LayoutDashboard, href: "/admin/dashboard" },
    { name: "Registrations", icon: ClipboardList, href: "/admin/dashboard/registrations" },
    { name: "Teams", icon: Users, href: "/admin/dashboard/teams" },
    { name: "Players", icon: UserPlus, href: "/admin/dashboard/players" },
    { name: "Auction", icon: Gavel, href: "/admin/dashboard/auction" },
    { name: "Matches", icon: CalendarDays, href: "/admin/dashboard/matches" },
    { name: "Live Controller", icon: Radio, href: "/admin/dashboard/live" },
    { name: "Points Table", icon: Trophy, href: "/admin/dashboard/points" },
    { name: "Settings", icon: Settings, href: "/admin/dashboard/settings" },
  ];

  return (
    <div className="flex h-screen bg-[#FFFBF5] text-slate-900 font-sans selection:bg-amber-300 overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 flex-shrink-0 border-r border-amber-200/80 flex flex-col h-full z-40 overflow-hidden bg-white relative shadow-sm">
        <div className="p-6 border-b border-amber-100 relative z-10">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 p-1 flex items-center justify-center">
              <img
                src="/evl-logo.png"
                alt="EVL Logo"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <span className="text-slate-900 font-black tracking-tight text-lg block leading-none">
                ADMIN
              </span>
              <span className="text-[10px] font-bold text-orange-600 uppercase tracking-widest">
                EVL Console
              </span>
            </div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto p-4 space-y-1.5">
          {menuItems.map((item) => {
            const isActive = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.name}
                href={item.href}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${
                  isActive
                    ? "bg-gradient-to-r from-amber-400/90 to-orange-500/90 text-slate-950 font-black border border-amber-400 shadow-sm"
                    : "text-slate-600 hover:text-slate-900 hover:bg-amber-50/70 font-medium border border-transparent"
                }`}
              >
                <Icon
                  className={`w-5 h-5 ${isActive ? "text-slate-950" : "text-slate-400"}`}
                />
                <span className="text-sm">{item.name}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-100 relative z-10">
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 px-4 py-3 rounded-xl text-rose-600 hover:bg-rose-50 hover:text-rose-700 transition-all w-full text-left font-bold text-sm"
          >
            <LogOut className="w-5 h-5" />
            Logout
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 h-full overflow-y-auto relative bg-slate-50">
        <div className="p-8 max-w-[1600px] mx-auto">{children}</div>
      </main>
    </div>
  );
}
