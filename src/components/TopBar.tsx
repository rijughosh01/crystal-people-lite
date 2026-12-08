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
          stroke="#5eead4"
          strokeWidth="1.35"
          strokeOpacity="0.8"
        />
      </svg>
    </div>
  );
}

export function CrystalAiIcon({
  className = "h-3.5 w-3.5",
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M12 2.5L19.5 8L17 19H7L4.5 8L12 2.5Z"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinejoin="round"
      />
      <path
        d="M12 7.5L13.15 10.6L16.25 11.75L13.15 12.9L12 16L10.85 12.9L7.75 11.75L10.85 10.6L12 7.5Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function CrystalAiBadge({
  className = "h-10 w-10",
}: {
  className?: string;
}) {
  return (
    <div
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-[#141413] via-[#152825] to-[#0f4c46] text-white ring-1 ring-teal-900/20 shadow-xs ${className}`}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className="h-5 w-5"
        aria-hidden="true"
      >
        <path
          d="M12 2.5L20 8.25L17.25 19.5H6.75L4 8.25L12 2.5Z"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
          strokeOpacity="0.9"
        />
        <path
          d="M4.2 8.35H19.8"
          stroke="#5eead4"
          strokeWidth="1.1"
          strokeOpacity="0.45"
        />
        <path
          d="M12 7.4L13.25 10.75L16.6 12L13.25 13.25L12 16.6L10.75 13.25L7.4 12L10.75 10.75L12 7.4Z"
          fill="#5eead4"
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
