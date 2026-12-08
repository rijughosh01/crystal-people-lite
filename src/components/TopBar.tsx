"use client";

import { ArrowLeftRight } from "lucide-react";
import { TeamMember } from "@/lib/types";

interface TopBarProps {
  currentUser: TeamMember;
  storageMode: "supabase" | "demo";
  aiConfigured: boolean;
  onSwitchUser: () => void;
}

export function BrandMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-lg bg-[#141413] text-white shadow-xs ${className}`}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className="h-4 w-4"
        aria-hidden="true"
      >
        <path
          d="M12 2.5L20.5 8.5L17.5 19.5H6.5L3.5 8.5L12 2.5Z"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <path
          d="M12 2.5V19.5M3.5 8.5H20.5"
          stroke="currentColor"
          strokeWidth="1.35"
          strokeOpacity="0.65"
        />
      </svg>
    </div>
  );
}

export function TopBar({
  currentUser,
  storageMode,
  aiConfigured,
  onSwitchUser,
}: TopBarProps) {
  const isLive = storageMode === "supabase" && aiConfigured;

  return (
    <header className="sticky top-0 z-30 border-b border-stone-200/90 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <BrandMark />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="truncate text-sm font-semibold tracking-tight text-stone-900 sm:text-base">
                Crystal People
              </span>
              <span className="hidden rounded border border-stone-200 bg-stone-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-stone-600 sm:inline-block">
                Check-Ins
              </span>
            </div>
            <p className="hidden truncate text-xs text-stone-500 sm:block">
              Crystal Group · 20-Member Performance Operations
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <div
            title={`Database: ${storageMode === "supabase" ? "Supabase PostgreSQL" : "Local Preview"} | AI: ${aiConfigured ? "Google Gemini" : "Local Fallback"}`}
            className="hidden items-center gap-1.5 rounded-full border border-stone-200 bg-stone-50 px-2.5 py-1 text-[11px] font-medium text-stone-600 md:inline-flex"
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isLive ? "bg-teal-600" : "bg-amber-500"
              }`}
            />
            <span>
              {storageMode === "supabase" ? "Supabase" : "Preview"} ·{" "}
              {aiConfigured ? "Gemini AI" : "Fallback"}
            </span>
          </div>

          <div className="flex items-center gap-2 rounded-full border border-stone-200 bg-stone-50/80 py-1 pl-1 pr-2.5 sm:pr-3">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-teal-900 text-[10px] font-semibold text-white">
              {currentUser.avatar_initials}
            </span>
            <div className="flex items-center gap-1.5 text-xs">
              <span className="max-w-[105px] truncate font-medium text-stone-900 sm:max-w-none">
                {currentUser.name}
              </span>
              <span className="hidden rounded bg-stone-200/80 px-1.5 py-0.5 text-[10px] font-medium capitalize text-stone-700 sm:inline-block">
                {currentUser.role}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onSwitchUser}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-700 transition hover:border-stone-300 hover:bg-stone-50 hover:text-stone-900 sm:px-3"
          >
            <ArrowLeftRight className="h-3.5 w-3.5 text-stone-500" />
            <span className="hidden sm:inline">Switch User</span>
          </button>
        </div>
      </div>
    </header>
  );
}
