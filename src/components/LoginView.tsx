"use client";

import { useMemo, useState } from "react";
import {
  Briefcase,
  ChevronRight,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { TeamMember, UserRole } from "@/lib/types";

interface LoginViewProps {
  members: TeamMember[];
  storageMode: "supabase" | "demo";
  aiConfigured: boolean;
  onLogin: (member: TeamMember) => void;
}

const HIGHLIGHT_EMPLOYEE_IDS = new Set(["emp-01", "emp-03", "emp-04"]);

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
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50/40 px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-4xl">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-600 text-base font-bold text-white shadow-md shadow-indigo-600/20">
              CP
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight text-slate-900">
                  Crystal People
                </h1>
                <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                  Lite
                </span>
              </div>
              <p className="text-sm text-slate-500">
                Monthly Performance Check-In Portal · 20-Employee Team
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span
              className={`rounded-full border px-2.5 py-1 font-medium ${
                storageMode === "supabase"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border-amber-200 bg-amber-50 text-amber-800"
              }`}
            >
              {storageMode === "supabase"
                ? "Supabase Connected"
                : "Preview Store Active"}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-medium ${
                aiConfigured
                  ? "border-indigo-200 bg-indigo-50 text-indigo-700"
                  : "border-slate-200 bg-slate-100 text-slate-600"
              }`}
            >
              <Sparkles className="h-3 w-3" />
              {aiConfigured ? "Gemini API Ready" : "AI Heuristic Preview"}
            </span>
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl shadow-slate-200/50">
          <div className="border-b border-slate-200 bg-slate-50/70 px-6 py-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  Sign in to your workspace
                </h2>
                <p className="text-sm text-slate-500">
                  Hardcoded prototype directory — pick a Manager or any of the
                  20 Employees to explore.
                </p>
              </div>

              <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
                <button
                  type="button"
                  onClick={() => setRoleTab("manager")}
                  className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition ${
                    roleTab === "manager"
                      ? "bg-indigo-600 text-white shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <ShieldCheck className="h-4 w-4" />
                  Manager ({managers.length})
                </button>
                <button
                  type="button"
                  onClick={() => setRoleTab("employee")}
                  className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition ${
                    roleTab === "employee"
                      ? "bg-indigo-600 text-white shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Users className="h-4 w-4" />
                  Employee (
                  {members.filter((m) => m.role === "employee").length})
                </button>
              </div>
            </div>
          </div>

          <div className="p-6">
            {roleTab === "manager" ? (
              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  {managers.map((mgr) => (
                    <button
                      key={mgr.id}
                      type="button"
                      onClick={() => onLogin(mgr)}
                      className="group flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 text-left transition hover:border-indigo-300 hover:bg-indigo-50/30 hover:shadow-sm"
                    >
                      <div className="flex items-center gap-3.5">
                        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-indigo-600 text-sm font-bold text-white">
                          {mgr.avatar_initials}
                        </div>
                        <div>
                          <div className="font-semibold text-slate-900">
                            {mgr.name}
                          </div>
                          <div className="text-xs text-slate-500">
                            {mgr.title}
                          </div>
                          <div className="mt-1 text-[11px] font-medium text-indigo-600">
                            {mgr.email}
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="h-5 w-5 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-indigo-600" />
                    </button>
                  ))}
                </div>

                <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-4 text-xs text-slate-600">
                  <span className="font-semibold text-indigo-900">
                    Manager capabilities:
                  </span>{" "}
                  Score any of the 20 team members (1–5) on Output Quality,
                  Attendance & Teamwork, run AI feedback consistency checks &
                  rewrites, inspect 3-month employee trends, and ask HR
                  questions in plain English.
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="employee-directory-search"
                      name="employee-directory-search"
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search 20 employees by name, role, or department..."
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-4 text-sm text-slate-900 outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100"
                    />
                  </div>
                  <div className="text-xs text-slate-500">
                    Tip: Try{" "}
                    <span className="font-semibold text-slate-700">
                      Karan Malhotra
                    </span>{" "}
                    (improving) or{" "}
                    <span className="font-semibold text-slate-700">
                      Ritik Joshi
                    </span>{" "}
                    (needs support)
                  </div>
                </div>

                <div className="grid max-h-[380px] gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2">
                  {employees.map((emp) => {
                    const isSample = HIGHLIGHT_EMPLOYEE_IDS.has(emp.id);
                    return (
                      <button
                        key={emp.id}
                        type="button"
                        onClick={() => onLogin(emp)}
                        className="group flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3.5 text-left transition hover:border-indigo-300 hover:bg-indigo-50/30"
                      >
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-800 text-xs font-semibold text-white">
                            {emp.avatar_initials}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="text-sm font-semibold text-slate-900">
                                {emp.name}
                              </span>
                              {isSample && (
                                <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">
                                  Sample Story
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 text-xs text-slate-500">
                              <Briefcase className="h-3 w-3 shrink-0" />
                              <span>{emp.title}</span>
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {emp.department}
                            </div>
                          </div>
                        </div>
                        <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-indigo-600" />
                      </button>
                    );
                  })}
                  {employees.length === 0 && (
                    <div className="col-span-2 py-8 text-center text-sm text-slate-500">
                      No employees match &ldquo;{search}&rdquo;.
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
