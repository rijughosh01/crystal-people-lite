"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Bot,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  History,
  Loader2,
  MessageSquareText,
  Search,
  Send,
  Sparkles,
  Users,
  Wand2,
} from "lucide-react";
import {
  computeOverallScore,
  formatMonthLabel,
  getCurrentMonthKey,
  getScoreTier,
} from "@/lib/formatters";
import {
  FeedbackAnalysisResult,
  HrQueryResult,
  Review,
  TeamMember,
} from "@/lib/types";
import { EmployeeTimelineView } from "./EmployeeTimelineView";

interface ManagerDashboardProps {
  manager: TeamMember;
  members: TeamMember[];
  reviews: Review[];
  onReviewSaved: (saved: Review, storageMode: "supabase" | "demo") => void;
}

type RosterFilter = "all" | "pending" | "reviewed" | "support";
type WorkspaceTab = "roster" | "hr-ai";
type DetailTab = "review" | "timeline";

const SCORE_LABELS: Record<number, string> = {
  1: "Critical gap",
  2: "Below bar",
  3: "Meets bar",
  4: "Strong",
  5: "Exceptional",
};

const SUGGESTED_HR_QUESTIONS = [
  "Who hasn't been reviewed this month?",
  "Who has scores below 3.0 or is declining?",
  "Who improved the most over the last 3 months?",
  "Compare average scores across departments this month",
];

function ScoreSelector({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (val: number) => void;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-800">{label}</span>
        <span className="text-xs font-medium text-indigo-700">
          {value}/5 · {SCORE_LABELS[value]}
        </span>
      </div>
      <div className="grid grid-cols-5 gap-1.5">
        {[1, 2, 3, 4, 5].map((num) => {
          const active = value === num;
          return (
            <button
              key={num}
              type="button"
              onClick={() => onChange(num)}
              className={`rounded-lg py-2 text-sm font-semibold transition ${
                active
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "border border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:bg-indigo-50"
              }`}
            >
              {num}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function ManagerDashboard({
  manager,
  members,
  reviews,
  onReviewSaved,
}: ManagerDashboardProps) {
  const employees = useMemo(
    () => members.filter((m) => m.role === "employee"),
    [members]
  );

  const membersById = useMemo(
    () => Object.fromEntries(members.map((m) => [m.id, m])),
    [members]
  );

  const availableMonths = useMemo(() => {
    const set = new Set<string>([
      getCurrentMonthKey(),
      "2026-12",
      "2026-11",
      "2026-10",
      "2026-09",
    ]);
    for (const r of reviews) {
      set.add(r.review_month);
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [reviews]);

  const initialEmployeeId = employees[0]?.id ?? "";
  const initialMonth = getCurrentMonthKey();
  const initialReview = reviews.find(
    (r) =>
      r.employee_id === initialEmployeeId && r.review_month === initialMonth
  );

  const [activeMonth, setActiveMonth] = useState<string>(initialMonth);
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>("roster");
  const [rosterFilter, setRosterFilter] = useState<RosterFilter>("all");
  const [departmentFilter, setDepartmentFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedEmployeeId, setSelectedEmployeeId] =
    useState<string>(initialEmployeeId);
  const [detailTab, setDetailTab] = useState<DetailTab>("review");

  // Review form state
  const [outputQuality, setOutputQuality] = useState(
    initialReview?.output_quality ?? 4
  );
  const [attendance, setAttendance] = useState(
    initialReview?.attendance ?? 4
  );
  const [teamwork, setTeamwork] = useState(initialReview?.teamwork ?? 4);
  const [comment, setComment] = useState(initialReview?.comment ?? "");
  const [saving, setSaving] = useState(false);
  const [saveBanner, setSaveBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // AI Feedback Guardrail state
  const [aiAnalysis, setAiAnalysis] = useState<FeedbackAnalysisResult | null>(
    null
  );
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);

  // HR Q&A Assistant state
  const [hrQuestion, setHrQuestion] = useState("");
  const [hrLoading, setHrLoading] = useState(false);
  const [hrError, setHrError] = useState<string | null>(null);
  const [hrResult, setHrResult] = useState<HrQueryResult | null>(null);

  const monthReviewsByEmployee = useMemo(() => {
    const map: Record<string, Review> = {};
    for (const r of reviews) {
      if (r.review_month === activeMonth) {
        map[r.employee_id] = r;
      }
    }
    return map;
  }, [reviews, activeMonth]);

  const latestReviewByEmployee = useMemo(() => {
    const map: Record<string, Review> = {};
    const sorted = [...reviews].sort((a, b) =>
      b.review_month.localeCompare(a.review_month)
    );
    for (const r of sorted) {
      if (!map[r.employee_id]) {
        map[r.employee_id] = r;
      }
    }
    return map;
  }, [reviews]);

  const departments = useMemo(
    () => Array.from(new Set(employees.map((e) => e.department))).sort(),
    [employees]
  );

  const kpis = useMemo(() => {
    const reviewedCount = employees.filter(
      (e) => Boolean(monthReviewsByEmployee[e.id])
    ).length;
    const pendingCount = employees.length - reviewedCount;
    const activeReviews = Object.values(monthReviewsByEmployee);
    const avgScore =
      activeReviews.length > 0
        ? Number(
            (
              activeReviews.reduce((s, r) => s + r.overall_score, 0) /
              activeReviews.length
            ).toFixed(2)
          )
        : 0;
    const supportCount = employees.filter((e) => {
      const ref = monthReviewsByEmployee[e.id] ?? latestReviewByEmployee[e.id];
      return ref ? ref.overall_score < 3.0 : false;
    }).length;

    return {
      total: employees.length,
      reviewedCount,
      pendingCount,
      avgScore,
      supportCount,
    };
  }, [employees, monthReviewsByEmployee, latestReviewByEmployee]);

  const filteredEmployees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return employees.filter((emp) => {
      if (departmentFilter !== "all" && emp.department !== departmentFilter) {
        return false;
      }
      if (
        q &&
        !emp.name.toLowerCase().includes(q) &&
        !emp.title.toLowerCase().includes(q)
      ) {
        return false;
      }

      const monthRev = monthReviewsByEmployee[emp.id];
      const latestRev = monthRev ?? latestReviewByEmployee[emp.id];

      if (rosterFilter === "pending" && monthRev) return false;
      if (rosterFilter === "reviewed" && !monthRev) return false;
      if (rosterFilter === "support" && (!latestRev || latestRev.overall_score >= 3.0)) {
        return false;
      }
      return true;
    });
  }, [
    employees,
    departmentFilter,
    searchQuery,
    rosterFilter,
    monthReviewsByEmployee,
    latestReviewByEmployee,
  ]);

  const selectedEmployee = useMemo(
    () =>
      employees.find((e) => e.id === selectedEmployeeId) ?? employees[0] ?? null,
    [employees, selectedEmployeeId]
  );

  function syncFormForSelection(employeeId: string, month: string) {
    const existing = reviews.find(
      (r) => r.employee_id === employeeId && r.review_month === month
    );
    if (existing) {
      setOutputQuality(existing.output_quality);
      setAttendance(existing.attendance);
      setTeamwork(existing.teamwork);
      setComment(existing.comment);
    } else {
      setOutputQuality(4);
      setAttendance(4);
      setTeamwork(4);
      setComment("");
    }
    setAiAnalysis(null);
    setAnalyzeError(null);
    setSaveBanner(null);
  }

  function handleSelectEmployee(employeeId: string) {
    setSelectedEmployeeId(employeeId);
    syncFormForSelection(employeeId, activeMonth);
  }

  function handleSelectMonth(month: string) {
    setActiveMonth(month);
    if (selectedEmployee) {
      syncFormForSelection(selectedEmployee.id, month);
    }
  }

  const draftOverall = computeOverallScore(outputQuality, attendance, teamwork);

  async function handleAnalyzeFeedback() {
    if (!selectedEmployee) return;
    if (comment.trim().length < 3) {
      setAnalyzeError("Write a brief draft comment first so AI can review it.");
      return;
    }

    setAnalyzing(true);
    setAnalyzeError(null);

    const recentComments = reviews
      .filter(
        (r) =>
          r.employee_id === selectedEmployee.id &&
          r.review_month !== activeMonth
      )
      .sort((a, b) => b.review_month.localeCompare(a.review_month))
      .slice(0, 2)
      .map((r) => `${r.review_month}: ${r.comment}`);

    try {
      const res = await fetch("/api/ai/analyze-feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeName: selectedEmployee.name,
          employeeTitle: selectedEmployee.title,
          outputQuality,
          attendance,
          teamwork,
          draftComment: comment,
          recentComments,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to analyze feedback.");
      }
      setAiAnalysis(data as FeedbackAnalysisResult);
    } catch (err) {
      setAnalyzeError(
        err instanceof Error ? err.message : "AI analysis failed."
      );
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleSubmitReview(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedEmployee) return;
    setSaving(true);
    setSaveBanner(null);

    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employee_id: selectedEmployee.id,
          manager_id: manager.id,
          review_month: activeMonth,
          output_quality: outputQuality,
          attendance,
          teamwork,
          comment,
          ai_consistency_note: aiAnalysis
            ? `${aiAnalysis.consistency_status}: ${aiAnalysis.consistency_reason}`
            : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save review.");
      }
      onReviewSaved(data.review as Review, data.storageMode);
      setSaveBanner({
        type: "success",
        text: `Saved ${formatMonthLabel(activeMonth)} check-in for ${selectedEmployee.name}.`,
      });
    } catch (err) {
      setSaveBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Could not save review.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function runHrQuery(queryText: string) {
    const trimmed = queryText.trim();
    if (!trimmed) return;
    setHrQuestion(trimmed);
    setHrLoading(true);
    setHrError(null);

    try {
      const res = await fetch("/api/ai/hr-query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: trimmed,
          activeMonth,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "HR AI query failed.");
      }
      setHrResult(data as HrQueryResult);
    } catch (err) {
      setHrError(err instanceof Error ? err.message : "HR AI query failed.");
    } finally {
      setHrLoading(false);
    }
  }

  function jumpToEmployee(employeeId: string, tab: DetailTab = "timeline") {
    setSelectedEmployeeId(employeeId);
    syncFormForSelection(employeeId, activeMonth);
    setDetailTab(tab);
    setWorkspaceTab("roster");
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Header & Month Picker + Workspace Switcher */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Manager Check-In Workspace
          </h1>
          <p className="text-sm text-slate-500">
            Score monthly performance across your 20-person team and surface
            coaching insights.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-sm">
            <Calendar className="h-4 w-4 text-indigo-600" />
            <label
              htmlFor="month-select"
              className="text-xs font-medium text-slate-500"
            >
              Cycle:
            </label>
            <select
              id="month-select"
              name="month-select"
              value={activeMonth}
              onChange={(e) => handleSelectMonth(e.target.value)}
              className="bg-transparent text-xs font-semibold text-slate-900 outline-none"
            >
              {availableMonths.map((m) => (
                <option key={m} value={m}>
                  {formatMonthLabel(m)} ({m})
                </option>
              ))}
            </select>
          </div>

          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
            <button
              type="button"
              onClick={() => setWorkspaceTab("roster")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                workspaceTab === "roster"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              Team Reviews ({kpis.total})
            </button>
            <button
              type="button"
              onClick={() => setWorkspaceTab("hr-ai")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                workspaceTab === "hr-ai"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Bot className="h-3.5 w-3.5" />
              Ask HR AI
            </button>
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => {
            setWorkspaceTab("roster");
            setRosterFilter("reviewed");
          }}
          className="rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-indigo-300"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Reviewed ({formatMonthLabel(activeMonth)})</span>
            <ClipboardCheck className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900">
              {kpis.reviewedCount}/{kpis.total}
            </span>
            <span className="text-xs font-medium text-emerald-700">
              {Math.round((kpis.reviewedCount / Math.max(1, kpis.total)) * 100)}
              %
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setWorkspaceTab("roster");
            setRosterFilter("pending");
          }}
          className="rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-amber-300"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Pending This Month</span>
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900">
              {kpis.pendingCount}
            </span>
            <span className="text-xs text-slate-500">employees left</span>
          </div>
        </button>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Team Monthly Average</span>
            <Sparkles className="h-4 w-4 text-indigo-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold text-slate-900">
              {kpis.avgScore > 0 ? kpis.avgScore.toFixed(2) : "—"}
            </span>
            <span className="text-xs text-slate-400">/ 5.0</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setWorkspaceTab("roster");
            setRosterFilter("support");
          }}
          className="rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-rose-300"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Needs Support (&lt; 3.0)</span>
            <AlertTriangle className="h-4 w-4 text-rose-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900">
              {kpis.supportCount}
            </span>
            <span className="text-xs text-rose-600">priority coaching</span>
          </div>
        </button>
      </div>

      {workspaceTab === "hr-ai" ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-5 flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Ask HR &amp; Team Performance Assistant
              </h2>
              <p className="text-xs text-slate-500">
                Ask plain-English questions across all 20 employees and their
                monthly check-in history for {formatMonthLabel(activeMonth)}.
              </p>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runHrQuery(hrQuestion);
            }}
            className="flex flex-col gap-2.5 sm:flex-row"
          >
            <input
              id="hr-ai-question"
              name="hr-ai-question"
              type="text"
              value={hrQuestion}
              onChange={(e) => setHrQuestion(e.target.value)}
              placeholder='e.g. "Who hasn’t been reviewed this month?" or "Who needs coaching on attendance?"'
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100"
            />
            <button
              type="submit"
              disabled={hrLoading || !hrQuestion.trim()}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {hrLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Querying...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  Ask AI
                </>
              )}
            </button>
          </form>

          <div className="mt-3 flex flex-wrap gap-2">
            {SUGGESTED_HR_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => void runHrQuery(q)}
                className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
              >
                {q}
              </button>
            ))}
          </div>

          {hrError && (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
              {hrError}
            </div>
          )}

          {hrResult && (
            <div className="mt-6 space-y-5 rounded-2xl border border-indigo-100 bg-indigo-50/40 p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-indigo-700">
                  Answer
                </span>
                <span className="text-[11px] text-slate-400">
                  {hrResult.notice
                    ? hrResult.notice
                    : hrResult.source === "gemini"
                    ? "Grounded via Gemini AI"
                    : "Preview Heuristic (add GEMINI_API_KEY for live Gemini)"}
                </span>
              </div>

              <p className="text-sm leading-relaxed text-slate-800">
                {hrResult.answer}
              </p>

              {hrResult.matched_employees.length > 0 && (
                <div>
                  <div className="mb-2.5 text-xs font-semibold text-slate-700">
                    Referenced Team Members (click to open profile)
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {hrResult.matched_employees.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => jumpToEmployee(item.id, "review")}
                        className="rounded-xl border border-slate-200 bg-white p-3 text-left transition hover:border-indigo-300 hover:shadow-sm"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-slate-900">
                            {item.name}
                          </span>
                          <span className="text-[11px] text-indigo-600">
                            {item.department}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-500">
                          {item.detail}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {hrResult.follow_up_suggestions.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 border-t border-indigo-100 pt-3">
                  <span className="text-[11px] font-medium text-slate-500">
                    Follow-up:
                  </span>
                  {hrResult.follow_up_suggestions.map((s, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => void runHrQuery(s)}
                      className="rounded-lg bg-white px-2.5 py-1 text-xs font-medium text-indigo-700 shadow-xs ring-1 ring-indigo-100 hover:bg-indigo-50"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Column: 20-Employee Roster */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:col-span-5">
            <div className="space-y-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="roster-search"
                  name="roster-search"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter 20 employees..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 outline-none focus:border-indigo-400 focus:bg-white"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1">
                  {(
                    [
                      { id: "all", label: "All" },
                      { id: "pending", label: "Pending" },
                      { id: "reviewed", label: "Reviewed" },
                      { id: "support", label: "Support" },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setRosterFilter(f.id)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                        rosterFilter === f.id
                          ? "bg-slate-900 text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <select
                  id="department-filter"
                  name="department-filter"
                  aria-label="Filter by department"
                  value={departmentFilter}
                  onChange={(e) => setDepartmentFilter(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 outline-none"
                >
                  <option value="all">All Depts</option>
                  {departments.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-3 max-h-[640px] space-y-2 overflow-y-auto pr-1">
              {filteredEmployees.map((emp) => {
                const activeRev = monthReviewsByEmployee[emp.id];
                const latestRev = activeRev ?? latestReviewByEmployee[emp.id];
                const isSelected = selectedEmployee?.id === emp.id;

                return (
                  <button
                    key={emp.id}
                    type="button"
                    onClick={() => handleSelectEmployee(emp.id)}
                    className={`flex w-full items-center justify-between rounded-xl border p-3 text-left transition ${
                      isSelected
                        ? "border-indigo-500 bg-indigo-50/50 ring-1 ring-indigo-500"
                        : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                          isSelected
                            ? "bg-indigo-600 text-white"
                            : "bg-slate-800 text-white"
                        }`}
                      >
                        {emp.avatar_initials}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-slate-900">
                          {emp.name}
                        </div>
                        <div className="truncate text-xs text-slate-500">
                          {emp.title} · {emp.department}
                        </div>
                      </div>
                    </div>

                    <div className="ml-2 shrink-0 text-right">
                      {activeRev ? (
                        <span
                          className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                            getScoreTier(activeRev.overall_score).badgeClass
                          }`}
                        >
                          {activeRev.overall_score.toFixed(1)}/5
                        </span>
                      ) : (
                        <span className="inline-block rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                          Pending
                        </span>
                      )}
                      {latestRev && !activeRev && (
                        <div className="mt-0.5 text-[10px] text-slate-400">
                          Last: {latestRev.overall_score.toFixed(1)}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}

              {filteredEmployees.length === 0 && (
                <p className="py-8 text-center text-xs text-slate-500">
                  No team members match the current filters.
                </p>
              )}
            </div>
          </div>

          {/* Right Column: Review Form + Employee Timeline */}
          <div className="lg:col-span-7">
            {selectedEmployee && (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 text-sm font-bold text-white">
                      {selectedEmployee.avatar_initials}
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-slate-900">
                        {selectedEmployee.name}
                      </h2>
                      <p className="text-xs text-slate-500">
                        {selectedEmployee.title} · {selectedEmployee.department}
                      </p>
                    </div>
                  </div>

                  <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
                    <button
                      type="button"
                      onClick={() => setDetailTab("review")}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        detailTab === "review"
                          ? "bg-white text-slate-900 shadow-xs"
                          : "text-slate-500 hover:text-slate-900"
                      }`}
                    >
                      <MessageSquareText className="h-3.5 w-3.5" />
                      {formatMonthLabel(activeMonth)} Check-In
                    </button>
                    <button
                      type="button"
                      onClick={() => setDetailTab("timeline")}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        detailTab === "timeline"
                          ? "bg-white text-slate-900 shadow-xs"
                          : "text-slate-500 hover:text-slate-900"
                      }`}
                    >
                      <History className="h-3.5 w-3.5" />
                      History &amp; AI Trend
                    </button>
                  </div>
                </div>

                {detailTab === "timeline" ? (
                  <EmployeeTimelineView
                    employee={selectedEmployee}
                    reviews={reviews}
                    membersById={membersById}
                    compact
                  />
                ) : (
                  <form onSubmit={handleSubmitReview} className="space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-4 py-3">
                      <div className="text-xs text-slate-600">
                        Review Cycle:{" "}
                        <span className="font-semibold text-slate-900">
                          {formatMonthLabel(activeMonth)}
                        </span>
                        {monthReviewsByEmployee[selectedEmployee.id] ? (
                          <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                            Updating existing check-in
                          </span>
                        ) : (
                          <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                            New check-in
                          </span>
                        )}
                      </div>
                      <div className="text-sm font-bold text-indigo-700">
                        Overall: {draftOverall.toFixed(2)} / 5
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                      <ScoreSelector
                        label="Output Quality"
                        value={outputQuality}
                        onChange={setOutputQuality}
                      />
                      <ScoreSelector
                        label="Attendance"
                        value={attendance}
                        onChange={setAttendance}
                      />
                      <ScoreSelector
                        label="Teamwork"
                        value={teamwork}
                        onChange={setTeamwork}
                      />
                    </div>

                    <div>
                      <div className="mb-1.5 flex items-center justify-between">
                        <label
                          htmlFor="review-comment"
                          className="text-xs font-semibold text-slate-800"
                        >
                          Written Manager Feedback
                        </label>
                        <button
                          type="button"
                          onClick={handleAnalyzeFeedback}
                          disabled={analyzing}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 disabled:opacity-50"
                        >
                          {analyzing ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              Checking...
                            </>
                          ) : (
                            <>
                              <Wand2 className="h-3.5 w-3.5" />
                              AI Check &amp; Improve Feedback
                            </>
                          )}
                        </button>
                      </div>
                      <textarea
                        id="review-comment"
                        name="review-comment"
                        rows={4}
                        value={comment}
                        onChange={(e) => setComment(e.target.value)}
                        placeholder={`Describe ${selectedEmployee.name}'s key deliverables, reliability, and collaboration in ${formatMonthLabel(activeMonth)}...`}
                        className="w-full rounded-xl border border-slate-200 bg-white p-3.5 text-sm text-slate-900 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                      />
                    </div>

                    {analyzeError && (
                      <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
                        {analyzeError}
                      </div>
                    )}

                    {/* AI Feedback Guardrail Card */}
                    {aiAnalysis && (
                      <div className="space-y-3.5 rounded-2xl border border-indigo-200 bg-indigo-50/40 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            {aiAnalysis.consistency_status === "aligned" && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Scores &amp; Comment Aligned
                              </span>
                            )}
                            {aiAnalysis.consistency_status === "warning" && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                                <AlertTriangle className="h-3.5 w-3.5" />
                                Needs Nuance
                              </span>
                            )}
                            {aiAnalysis.consistency_status === "mismatch" && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
                                <AlertTriangle className="h-3.5 w-3.5" />
                                Score / Comment Mismatch
                              </span>
                            )}
                            <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-medium text-slate-700 ring-1 ring-slate-200">
                              Specificity: {aiAnalysis.specificity_score}/10
                            </span>
                          </div>

                          <span className="text-[11px] text-slate-400">
                            {aiAnalysis.notice
                              ? aiAnalysis.notice
                              : aiAnalysis.source === "gemini"
                              ? "Gemini AI Coach"
                              : "Heuristic Preview"}
                          </span>
                        </div>

                        <p className="text-xs leading-relaxed text-slate-700">
                          {aiAnalysis.consistency_reason}
                        </p>

                        {aiAnalysis.missing_context.length > 0 && (
                          <div className="text-xs text-slate-600">
                            <span className="font-semibold text-slate-800">
                              Ways to make this sharper:{" "}
                            </span>
                            {aiAnalysis.missing_context.join(" · ")}
                          </div>
                        )}

                        <div className="rounded-xl border border-indigo-100 bg-white p-3.5">
                          <div className="mb-1.5 flex items-center justify-between">
                            <span className="text-[11px] font-semibold uppercase tracking-wide text-indigo-700">
                              Suggested Calibrated Rewrite
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setComment(aiAnalysis.suggested_rewrite)
                              }
                              className="rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-indigo-700"
                            >
                              Use Rewrite
                            </button>
                          </div>
                          <p className="text-xs leading-relaxed text-slate-700">
                            {aiAnalysis.suggested_rewrite}
                          </p>
                        </div>

                        {aiAnalysis.improvement_actions.length > 0 && (
                          <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3">
                            <div className="mb-1 text-[11px] font-semibold text-amber-900">
                              Suggested 30-Day Coaching Actions (Low-Score
                              Support)
                            </div>
                            <ul className="list-disc space-y-1 pl-4 text-xs text-amber-900/90">
                              {aiAnalysis.improvement_actions.map((act, i) => (
                                <li key={i}>{act}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    )}

                    {saveBanner && (
                      <div
                        className={`rounded-xl border px-4 py-2.5 text-xs font-medium ${
                          saveBanner.type === "success"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                            : "border-rose-200 bg-rose-50 text-rose-700"
                        }`}
                      >
                        {saveBanner.text}
                      </div>
                    )}

                    <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-3">
                      <button
                        type="submit"
                        disabled={saving || comment.trim().length < 5}
                        className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {saving ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Saving...
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="h-4 w-4" />
                            Submit Monthly Review
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
