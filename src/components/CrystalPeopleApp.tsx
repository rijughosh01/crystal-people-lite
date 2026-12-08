"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { Review, TeamMember } from "@/lib/types";
import { EmployeeTimelineView } from "./EmployeeTimelineView";
import { LoginView } from "./LoginView";
import { ManagerDashboard } from "./ManagerDashboard";
import { TopBar } from "./TopBar";

const SESSION_STORAGE_KEY = "crystal_people_lite_user_id";

interface BootstrapResponse {
  storageMode: "supabase" | "demo";
  aiConfigured: boolean;
  members: TeamMember[];
  reviews: Review[];
  supabaseError?: string;
}

export function CrystalPeopleApp() {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [storageMode, setStorageMode] = useState<"supabase" | "demo">("demo");
  const [aiConfigured, setAiConfigured] = useState(false);
  const [supabaseError, setSupabaseError] = useState<string | undefined>();
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const res = await fetch("/api/data", { cache: "no-store" });
        const data = (await res.json()) as BootstrapResponse & { error?: string };
        if (!res.ok) {
          throw new Error(data.error || "Failed to load application data");
        }
        if (!active) return;

        setStorageMode(data.storageMode);
        setAiConfigured(data.aiConfigured);
        setSupabaseError(data.supabaseError);
        setMembers(data.members);
        setReviews(data.reviews);

        const savedId = window.localStorage.getItem(SESSION_STORAGE_KEY);
        if (savedId && data.members.some((m) => m.id === savedId)) {
          setCurrentUserId(savedId);
        }
      } catch (err) {
        if (!active) return;
        setLoadError(
          err instanceof Error ? err.message : "Failed to initialize app"
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, []);

  const membersById = useMemo(
    () => Object.fromEntries(members.map((m) => [m.id, m])),
    [members]
  );

  const currentUser = currentUserId ? membersById[currentUserId] ?? null : null;

  function handleLogin(member: TeamMember) {
    setCurrentUserId(member.id);
    window.localStorage.setItem(SESSION_STORAGE_KEY, member.id);
  }

  function handleSwitchUser() {
    setCurrentUserId(null);
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
  }

  function handleReviewSaved(saved: Review, mode: "supabase" | "demo") {
    setStorageMode(mode);
    setReviews((prev) => {
      const idx = prev.findIndex(
        (r) =>
          r.employee_id === saved.employee_id &&
          r.review_month === saved.review_month
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = saved;
        return next;
      }
      return [saved, ...prev];
    });
  }

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-50 text-slate-600">
        <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
        <p className="text-sm font-medium">Loading Crystal People (Lite)...</p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-sm">
          <AlertCircle className="mx-auto mb-3 h-8 w-8 text-rose-600" />
          <h1 className="text-base font-semibold text-slate-900">
            Could not load Crystal People
          </h1>
          <p className="mt-1 text-sm text-slate-500">{loadError}</p>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <LoginView
        members={members}
        storageMode={storageMode}
        aiConfigured={aiConfigured}
        onLogin={handleLogin}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <TopBar
        currentUser={currentUser}
        storageMode={storageMode}
        aiConfigured={aiConfigured}
        onSwitchUser={handleSwitchUser}
      />

      <main className="px-4 py-6 sm:px-6 sm:py-8">
        {supabaseError && (
          <div className="mx-auto mb-6 flex max-w-7xl items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <span className="font-semibold">
                Supabase fallback active:
              </span>{" "}
              {supabaseError}. Run{" "}
              <code className="rounded bg-amber-100 px-1 py-0.5 font-mono">
                supabase/setup.sql
              </code>{" "}
              in your Supabase SQL Editor and refresh.
            </div>
          </div>
        )}

        {currentUser.role === "manager" ? (
          <ManagerDashboard
            manager={currentUser}
            members={members}
            reviews={reviews}
            onReviewSaved={handleReviewSaved}
          />
        ) : (
          <EmployeeTimelineView
            employee={currentUser}
            reviews={reviews}
            membersById={membersById}
          />
        )}
      </main>
    </div>
  );
}
