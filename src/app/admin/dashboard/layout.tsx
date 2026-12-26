"use client";

import { useEffect, useState } from "react";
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
  Menu,
  X,
} from "lucide-react";

export default function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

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
    <div className="admin-console pb-[env(safe-area-inset-bottom)] flex flex-col lg:flex-row h-screen supports-[height:100dvh]:h-[100dvh] bg-[#FFFBF5] text-slate-900 font-sans selection:bg-amber-300 overflow-hidden">
      {/* Phone and tablet top bar */}
      <header className="lg:hidden shrink-0 h-14 px-4 flex items-center justify-between border-b border-amber-200/80 bg-white shadow-sm">
        <Link href="/admin/dashboard" className="flex items-center gap-2.5">
          <img src="/evl-logo.png" alt="" className="w-8 h-8 object-contain" />
          <span className="font-black tracking-tight text-lg">EVL ADMIN</span>
        </Link>
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          aria-label="Open menu"
          aria-expanded={menuOpen}
          aria-controls="admin-menu"
          className="p-2.5 -mr-1 rounded-xl border border-amber-200 bg-amber-50/70 hover:bg-amber-100"
        >
          <Menu className="w-5 h-5" />
        </button>
      </header>

      {menuOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-slate-900/50"
          onClick={() => setMenuOpen(false)}
        />
      )}

      {/* Sidebar: slides in on phones and tablets, always open on desktop */}
      <aside
        id="admin-menu"
        className={`fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] flex flex-col overflow-hidden bg-white border-r border-amber-200/80 shadow-xl transition-[transform,visibility] duration-200 lg:visible lg:static lg:z-40 lg:h-full lg:w-64 lg:shrink-0 lg:translate-x-0 lg:shadow-sm ${
          menuOpen ? "visible translate-x-0" : "invisible -translate-x-full"
        }`}
      >
        <button
          type="button"
          onClick={() => setMenuOpen(false)}
          aria-label="Close menu"
          className="lg:hidden absolute top-4 right-3 z-20 p-2.5 rounded-xl text-slate-600 hover:bg-slate-100"
        >
          <X className="w-5 h-5" />
        </button>
        <div className="p-4 lg:p-6 border-b border-amber-100 relative z-10">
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
                onClick={() => setMenuOpen(false)}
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
      <main className="flex-1 min-h-0 min-w-0 lg:h-full overflow-y-auto relative bg-slate-50">
        <div className="p-4 sm:p-6 lg:p-8 max-w-[1600px] mx-auto">{children}</div>
      </main>
    </div>
  );
}
