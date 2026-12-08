"use client";

import { ArrowLeftRight, Database, Sparkles, UserCheck } from "lucide-react";
import { TeamMember } from "@/lib/types";

interface TopBarProps {
  currentUser: TeamMember;
  storageMode: "supabase" | "demo";
  aiConfigured: boolean;
  onSwitchUser: () => void;
}

export function TopBar({
  currentUser,
  storageMode,
  aiConfigured,
  onSwitchUser,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-sm font-bold text-white shadow-sm">
            CP
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-semibold tracking-tight text-slate-900">
                Crystal People
              </span>
              <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                Lite
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Crystal Group · Monthly Performance Check-Ins
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span
            title={
              storageMode === "supabase"
                ? "Connected to Supabase PostgreSQL"
                : "Running on local preview dataset (add Supabase keys in .env.local to persist to PostgreSQL)"
            }
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
              storageMode === "supabase"
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-amber-200 bg-amber-50 text-amber-800"
            }`}
          >
            <Database className="h-3.5 w-3.5" />
            {storageMode === "supabase" ? "Supabase Live" : "Preview Store"}
          </span>

          <span
            title={
              aiConfigured
                ? "Connected to Google Gemini API"
                : "Running local heuristic preview (add GEMINI_API_KEY in .env.local for live Gemini AI)"
            }
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
              aiConfigured
                ? "border-indigo-200 bg-indigo-50 text-indigo-700"
                : "border-slate-200 bg-slate-100 text-slate-600"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            {aiConfigured ? "Gemini AI Ready" : "AI Fallback Mode"}
          </span>

          <div className="hidden h-5 w-px bg-slate-200 sm:block" />

          <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 py-1 pl-1.5 pr-3">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-800 text-[11px] font-semibold text-white">
              {currentUser.avatar_initials}
            </span>
            <div className="text-xs leading-tight">
              <span className="font-semibold text-slate-900">
                {currentUser.name}
              </span>
              <span className="ml-1.5 inline-flex items-center gap-0.5 text-[11px] font-medium capitalize text-indigo-600">
                <UserCheck className="h-3 w-3" />
                {currentUser.role}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onSwitchUser}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 hover:text-slate-900"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            Switch User
          </button>
        </div>
      </div>
    </header>
  );
}
