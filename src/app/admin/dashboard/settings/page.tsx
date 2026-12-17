"use client";

import { Settings } from "lucide-react";

export default function SettingsManagement() {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-black text-slate-900 tracking-tight">SYSTEM SETTINGS</h1>
      <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center shadow-sm">
        <Settings className="w-16 h-16 text-slate-300 mx-auto mb-4" />
        <h3 className="text-xl font-bold text-slate-900 mb-2">Admin Configuration</h3>
        <p className="text-slate-600">Configure global tournament rules and permissions here.</p>
      </div>
    </div>
  );
}
