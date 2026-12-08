"use client";

import { useMemo, useState } from "react";
import { ArrowUpRight, Search, Shield, Users } from "lucide-react";
import { TeamMember, UserRole } from "@/lib/types";
import { BrandMark } from "./TopBar";

interface LoginViewProps {
  members: TeamMember[];
  storageMode: "supabase" | "demo";
  aiConfigured: boolean;
  onLogin: (member: TeamMember) => void;
}

const SAMPLE_BADGES: Record<string, { label: string; className: string }> = {
  "emp-01": {
    label: "Top Performer",
    className: "bg-teal-50 text-teal-800 border-teal-200/80",
  },
  "emp-03": {
    label: "Rising Trend",
    className: "bg-sky-50 text-sky-800 border-sky-200/80",
  },
  "emp-04": {
    label: "Coaching Focus",
    className: "bg-rose-50 text-rose-800 border-rose-200/80",
  },
};

export function LoginView({
  members,
  storageMode,
  aiConfigured,
  onLogin,
}: LoginViewProps) {
  const [roleTab, setRoleTab] = useState<UserRole>("manager");
  const [search, setSearch] = useState("");

  const managers = useMemo(
    () => members.filter((m) => m.role === "manager"),
    [members]
  );

  const employees = useMemo(() => {
    const query = search.trim().toLowerCase();
    return members
      .filter((m) => m.role === "employee")
      .filter(
        (m) =>
          !query ||
          m.name.toLowerCase().includes(query) ||
          m.department.toLowerCase().includes(query) ||
          m.title.toLowerCase().includes(query)
      );
  }, [members, search]);

  return (
    <div className="min-h-screen bg-[#f6f6f3] text-stone-900 lg:grid lg:grid-cols-12">
      {/* Left Editorial Brand Panel */}
      <aside className="relative flex flex-col justify-between overflow-hidden bg-[#141615] px-6 py-8 text-stone-100 sm:px-10 sm:py-10 lg:col-span-5 lg:px-12 lg:py-12">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              "linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)",
            backgroundSize: "48px 48px",
          }}
        />

        <div className="relative z-10">
          <div className="flex items-center gap-3">
            <BrandMark className="h-9 w-9 border border-white/15 bg-white/10" />
            <div>
              <div className="text-sm font-semibold tracking-tight text-white">
                Crystal People
              </div>
              <div className="text-xs text-stone-400">
                Crystal Group · Internal People Ops
              </div>
            </div>
          </div>

          <div className="mt-8 lg:mt-14">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-teal-400">
              Monthly Check-In Portal
            </p>
            <h1 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl lg:text-4xl lg:leading-[1.15]">
              Thoughtful reviews, minus the busywork.
            </h1>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-stone-400">
              Track monthly check-ins across a 20-person team, catch score-to-comment
              mismatches before publishing, and turn feedback into clear growth
              timelines.
            </p>
          </div>

          <dl className="mt-8 hidden grid-cols-3 gap-4 border-t border-white/10 pt-6 sm:grid lg:mt-12">
            <div>
              <dt className="text-[11px] text-stone-400">Team Size</dt>
              <dd className="mt-1 text-lg font-semibold tabular-nums text-white">
                20
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-stone-400">Dimensions</dt>
              <dd className="mt-1 text-lg font-semibold tabular-nums text-white">
                3 Core
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-stone-400">History</dt>
              <dd className="mt-1 text-lg font-semibold tabular-nums text-white">
                4 Months
              </dd>
            </div>
          </dl>
        </div>

        <div className="relative z-10 mt-8 flex flex-wrap items-center gap-3 border-t border-white/10 pt-5 text-xs text-stone-400">
          <span className="inline-flex items-center gap-2">
            <span
              className={`h-2 w-2 rounded-full ${
                storageMode === "supabase" ? "bg-teal-400" : "bg-amber-400"
              }`}
            />
            {storageMode === "supabase"
              ? "Supabase PostgreSQL Connected"
              : "Preview Store Active"}
          </span>
          <span className="text-stone-600">·</span>
          <span>
            {aiConfigured ? "Google Gemini AI Ready" : "AI Fallback Mode"}
          </span>
        </div>
      </aside>

      {/* Right Access Selector */}
      <main className="flex items-center justify-center px-4 py-8 sm:px-8 lg:col-span-7 lg:px-14 lg:py-12">
        <div className="w-full max-w-2xl">
          <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-xl font-semibold tracking-tight text-stone-900 sm:text-2xl">
                Choose a workspace profile
              </h2>
              <p className="mt-1 text-sm text-stone-500">
                Prototype directory — sign in as a Manager or any of the 20
                team members.
              </p>
            </div>

            <div className="inline-flex self-start rounded-xl border border-stone-200 bg-white p-1 shadow-2xs">
              <button
                type="button"
                onClick={() => setRoleTab("manager")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                  roleTab === "manager"
                    ? "bg-[#141413] text-white"
                    : "text-stone-600 hover:text-stone-900"
                }`}
              >
                <Shield className="h-3.5 w-3.5" />
                Manager ({managers.length})
              </button>
              <button
                type="button"
                onClick={() => setRoleTab("employee")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                  roleTab === "employee"
                    ? "bg-[#141413] text-white"
                    : "text-stone-600 hover:text-stone-900"
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                Employee ({members.filter((m) => m.role === "employee").length})
              </button>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-stone-200/90 bg-white shadow-xs">
            {roleTab === "manager" ? (
              <div className="divide-y divide-stone-100">
                {managers.map((mgr) => (
                  <button
                    key={mgr.id}
                    type="button"
                    onClick={() => onLogin(mgr)}
                    className="group flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition hover:bg-stone-50/80 sm:px-6 sm:py-5"
                  >
                    <div className="flex min-w-0 items-center gap-4">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-teal-900 text-sm font-semibold text-white">
                        {mgr.avatar_initials}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-semibold text-stone-900 sm:text-base">
                            {mgr.name}
                          </span>
                          <span className="rounded border border-stone-200 bg-stone-100 px-1.5 py-0.5 text-[10px] font-medium text-stone-600">
                            Manager
                          </span>
                        </div>
                        <p className="truncate text-xs text-stone-500 sm:text-sm">
                          {mgr.title}
                        </p>
                        <p className="mt-0.5 truncate font-mono text-[11px] text-stone-400">
                          {mgr.email}
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 transition group-hover:border-stone-900 group-hover:bg-[#141413] group-hover:text-white">
                      Enter
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </span>
                  </button>
                ))}
                <div className="bg-stone-50/70 px-5 py-4 text-xs leading-relaxed text-stone-600 sm:px-6">
                  Managers can rate Output Quality, Attendance &amp; Teamwork
                  (1–5), run AI score-vs-comment consistency checks, inspect
                  3-month trajectories, and query team status in plain English.
                </div>
              </div>
            ) : (
              <div>
                <div className="border-b border-stone-200 bg-stone-50/60 p-4">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                    <input
                      id="employee-directory-search"
                      name="employee-directory-search"
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search by name, role, or department..."
                      className="w-full rounded-xl border border-stone-200 bg-white py-2.5 pl-10 pr-4 text-sm text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/10"
                    />
                  </div>
                </div>

                <div className="thin-scrollbar max-h-[420px] divide-y divide-stone-100 overflow-y-auto">
                  {employees.map((emp) => {
                    const badge = SAMPLE_BADGES[emp.id];
                    return (
                      <button
                        key={emp.id}
                        type="button"
                        onClick={() => onLogin(emp)}
                        className="group flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition hover:bg-stone-50 sm:px-5"
                      >
                        <div className="flex min-w-0 items-center gap-3.5">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-stone-800 text-xs font-semibold text-white">
                            {emp.avatar_initials}
                          </span>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="truncate text-sm font-semibold text-stone-900">
                                {emp.name}
                              </span>
                              {badge && (
                                <span
                                  className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${badge.className}`}
                                >
                                  {badge.label}
                                </span>
                              )}
                            </div>
                            <p className="truncate text-xs text-stone-500">
                              {emp.title} · {emp.department}
                            </p>
                          </div>
                        </div>
                        <ArrowUpRight className="h-4 w-4 shrink-0 text-stone-400 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-stone-900" />
                      </button>
                    );
                  })}

                  {employees.length === 0 && (
                    <div className="px-6 py-10 text-center text-sm text-stone-500">
                      No team members match &ldquo;{search}&rdquo;.
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
