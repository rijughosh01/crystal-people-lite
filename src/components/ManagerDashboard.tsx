"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Check,
  History,
  Loader2,
  MessageSquareText,
  Search,
  Send,
  Users,
} from "lucide-react";
import { CrystalAiBadge, CrystalAiIcon } from "./TopBar";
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

function ScoreRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (val: number) => void;
}) {
  const activeTone =
    value >= 4
      ? "bg-teal-800 text-white border-teal-800"
      : value === 3
      ? "bg-stone-900 text-white border-stone-900"
      : "bg-rose-700 text-white border-rose-700";

  return (
    <div className="flex flex-col gap-2.5 rounded-xl border border-stone-200/80 bg-stone-50/50 p-3.5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <div className="text-xs font-semibold text-stone-900">{label}</div>
        <div className="text-[11px] text-stone-500">
          {value}/5 · {SCORE_LABELS[value]}
        </div>
      </div>

      <div className="grid grid-cols-5 gap-1.5 sm:w-56">
        {[1, 2, 3, 4, 5].map((num) => {
          const active = value === num;
          return (
            <button
              key={num}
              type="button"
              onClick={() => onChange(num)}
              className={`rounded-lg border py-1.5 text-xs font-semibold tabular-nums transition sm:text-sm ${
                active
                  ? activeTone
                  : "border-stone-200 bg-white text-stone-700 hover:border-stone-400 hover:bg-stone-100"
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
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);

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
    const reviewedCount = employees.filter((e) =>
      Boolean(monthReviewsByEmployee[e.id])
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
      completionPct: Math.round(
        (reviewedCount / Math.max(1, employees.length)) * 100
      ),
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
      if (
        rosterFilter === "support" &&
        (!latestRev || latestRev.overall_score >= 3.0)
      ) {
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
    setMobileDetailOpen(true);
  }

  function handleSelectMonth(month: string) {
    setActiveMonth(month);
    if (selectedEmployee) {
      syncFormForSelection(selectedEmployee.id, month);
    }
  }

  const draftOverall = computeOverallScore(outputQuality, attendance, teamwork);

  const nextPendingEmployee = useMemo(
    () =>
      employees.find(
        (e) =>
          e.id !== selectedEmployee?.id && !monthReviewsByEmployee[e.id]
      ) ?? null,
    [employees, selectedEmployee?.id, monthReviewsByEmployee]
  );

  const hasLowScore =
    outputQuality <= 2 ||
    attendance <= 2 ||
    teamwork <= 2 ||
    draftOverall < 3.0;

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
    setMobileDetailOpen(true);
  }

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      {/* Header & Controls */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-stone-900 sm:text-2xl">
            Team Check-Ins
          </h1>
          <p className="mt-0.5 text-xs text-stone-500 sm:text-sm">
            Monthly ratings, written coaching, and AI cycle insights for{" "}
            {formatMonthLabel(activeMonth)}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-3 py-2 shadow-2xs">
            <Calendar className="h-3.5 w-3.5 text-stone-500" />
            <label
              htmlFor="month-select"
              className="text-xs font-medium text-stone-500"
            >
              Cycle
            </label>
            <select
              id="month-select"
              name="month-select"
              value={activeMonth}
              onChange={(e) => handleSelectMonth(e.target.value)}
              className="bg-transparent text-xs font-semibold text-stone-900 outline-none"
            >
              {availableMonths.map((m) => (
                <option key={m} value={m}>
                  {formatMonthLabel(m)} ({m})
                </option>
              ))}
            </select>
          </div>

          <div className="inline-flex rounded-xl border border-stone-200 bg-white p-1 shadow-2xs">
            <button
              type="button"
              onClick={() => setWorkspaceTab("roster")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                workspaceTab === "roster"
                  ? "bg-[#141413] text-white"
                  : "text-stone-600 hover:text-stone-900"
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              Roster ({kpis.total})
            </button>
            <button
              type="button"
              onClick={() => setWorkspaceTab("hr-ai")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                workspaceTab === "hr-ai"
                  ? "bg-[#141413] text-white"
                  : "text-stone-600 hover:text-stone-900"
              }`}
            >
              <CrystalAiIcon className="h-3.5 w-3.5" />
              Ask HR AI
            </button>
          </div>
        </div>
      </div>

      {/* Unified Editorial Metrics Bar */}
      <section className="grid grid-cols-2 divide-y divide-stone-200/80 overflow-hidden rounded-2xl border border-stone-200/90 bg-white shadow-2xs sm:divide-y-0 sm:divide-x lg:grid-cols-4">
        <button
          type="button"
          onClick={() => {
            setWorkspaceTab("roster");
            setRosterFilter("reviewed");
            setMobileDetailOpen(false);
          }}
          className="flex flex-col justify-between p-4 text-left transition hover:bg-stone-50/80 sm:px-5"
        >
          <span className="text-[11px] font-medium uppercase tracking-wider text-stone-400">
            Reviewed
          </span>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-xl font-semibold tabular-nums text-stone-900 sm:text-2xl">
              {kpis.reviewedCount}
              <span className="text-sm font-normal text-stone-400">
                /{kpis.total}
              </span>
            </span>
            <span className="text-xs font-semibold tabular-nums text-teal-700">
              {kpis.completionPct}%
            </span>
          </div>
          <div className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-stone-100">
            <div
              className="h-full rounded-full bg-teal-700 transition-all"
              style={{ width: `${kpis.completionPct}%` }}
            />
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setWorkspaceTab("roster");
            setRosterFilter("pending");
            setMobileDetailOpen(false);
          }}
          className="flex flex-col justify-between border-l border-stone-200/80 p-4 text-left transition hover:bg-stone-50/80 sm:border-l-0 sm:px-5"
        >
          <span className="text-[11px] font-medium uppercase tracking-wider text-stone-400">
            Pending Review
          </span>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-xl font-semibold tabular-nums text-stone-900 sm:text-2xl">
              {kpis.pendingCount}
            </span>
            <span className="text-xs text-amber-700">
              for {formatMonthLabel(activeMonth)}
            </span>
          </div>
          <span className="mt-2 text-[11px] text-stone-400">
            Click to filter queue
          </span>
        </button>

        <div className="flex flex-col justify-between p-4 sm:px-5">
          <span className="text-[11px] font-medium uppercase tracking-wider text-stone-400">
            Team Average
          </span>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-xl font-semibold tabular-nums text-stone-900 sm:text-2xl">
              {kpis.avgScore > 0 ? kpis.avgScore.toFixed(2) : "—"}
            </span>
            <span className="text-xs text-stone-400">/ 5.0</span>
          </div>
          <span className="mt-2 text-[11px] text-stone-400">
            Across 3 dimensions
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            setWorkspaceTab("roster");
            setRosterFilter("support");
            setMobileDetailOpen(false);
          }}
          className="flex flex-col justify-between border-l border-stone-200/80 p-4 text-left transition hover:bg-stone-50/80 sm:border-l-0 sm:px-5"
        >
          <span className="text-[11px] font-medium uppercase tracking-wider text-stone-400">
            Needs Support
          </span>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-xl font-semibold tabular-nums text-stone-900 sm:text-2xl">
              {kpis.supportCount}
            </span>
            <span className="text-xs text-rose-700">below 3.0</span>
          </div>
          <span className="mt-2 text-[11px] text-stone-400">
            Priority coaching
          </span>
        </button>
      </section>

      {workspaceTab === "hr-ai" ? (
        <section className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-2xs sm:p-6">
          <div className="mb-5 flex items-start gap-3.5">
            <CrystalAiBadge />
            <div>
              <h2 className="text-base font-semibold text-stone-900">
                HR &amp; People Analytics Assistant
              </h2>
              <p className="text-xs text-stone-500">
                Query all 20 employees and their review records for{" "}
                {formatMonthLabel(activeMonth)} in plain English.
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
              placeholder='e.g. "Who hasn’t been reviewed this month?"'
              className="flex-1 rounded-xl border border-stone-200 bg-stone-50/60 px-4 py-3 text-sm text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-teal-700 focus:bg-white focus:ring-2 focus:ring-teal-700/10"
            />
            <button
              type="submit"
              disabled={hrLoading || !hrQuestion.trim()}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#141413] px-5 py-3 text-sm font-medium text-white transition hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-50"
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
                className="rounded-full border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-medium text-stone-700 transition hover:border-stone-400 hover:bg-stone-100"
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
            <div className="mt-6 space-y-5 rounded-2xl border border-stone-200 border-l-4 border-l-teal-700 bg-stone-50/60 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-teal-800">
                  Response
                </span>
                <span className="text-[11px] text-stone-400">
                  {hrResult.notice
                    ? hrResult.notice
                    : hrResult.source === "gemini"
                    ? "Grounded via Gemini AI"
                    : "Local Heuristic"}
                </span>
              </div>

              <p className="text-sm leading-relaxed text-stone-800">
                {hrResult.answer}
              </p>

              {hrResult.matched_employees.length > 0 && (
                <div>
                  <div className="mb-2.5 text-xs font-semibold text-stone-700">
                    Matched Team Members
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {hrResult.matched_employees.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => jumpToEmployee(item.id, "review")}
                        className="rounded-xl border border-stone-200 bg-white p-3.5 text-left transition hover:border-teal-700 hover:shadow-2xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-xs font-semibold text-stone-900">
                            {item.name}
                          </span>
                          <span className="shrink-0 text-[11px] font-medium text-teal-800">
                            {item.department}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-stone-500">
                          {item.detail}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {hrResult.follow_up_suggestions.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 border-t border-stone-200/80 pt-3">
                  <span className="text-[11px] font-medium text-stone-500">
                    Follow-up:
                  </span>
                  {hrResult.follow_up_suggestions.map((s, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => void runHrQuery(s)}
                      className="rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs font-medium text-stone-700 hover:border-stone-400 hover:bg-stone-50"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Master Column: 20-Employee Roster (hidden on mobile when detail drawer open) */}
          <aside
            className={`min-w-0 overflow-hidden rounded-2xl border border-stone-200/90 bg-white shadow-2xs lg:col-span-5 lg:block ${
              mobileDetailOpen ? "hidden" : "block"
            }`}
          >
            <div className="space-y-3 border-b border-stone-200/80 p-4">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  id="roster-search"
                  name="roster-search"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search 20 employees..."
                  className="w-full rounded-xl border border-stone-200 bg-stone-50/70 py-2 pl-9 pr-3 text-xs text-stone-900 outline-none placeholder:text-stone-400 focus:border-teal-700 focus:bg-white"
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
                          ? "bg-[#141413] text-white"
                          : "bg-stone-100 text-stone-600 hover:bg-stone-200/70"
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
                  className="rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs text-stone-700 outline-none"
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

            <div className="thin-scrollbar max-h-[600px] divide-y divide-stone-100 overflow-y-auto lg:max-h-[640px]">
              {filteredEmployees.map((emp) => {
                const activeRev = monthReviewsByEmployee[emp.id];
                const latestRev = activeRev ?? latestReviewByEmployee[emp.id];
                const isSelected = selectedEmployee?.id === emp.id;

                return (
                  <button
                    key={emp.id}
                    type="button"
                    onClick={() => handleSelectEmployee(emp.id)}
                    className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition ${
                      isSelected
                        ? "bg-stone-100/90 lg:border-l-[3px] lg:border-l-teal-800"
                        : "bg-white hover:bg-stone-50"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                          isSelected
                            ? "bg-teal-900 text-white"
                            : "bg-stone-800 text-white"
                        }`}
                      >
                        {emp.avatar_initials}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-stone-900">
                          {emp.name}
                        </div>
                        <div className="truncate text-xs text-stone-500">
                          {emp.title} · {emp.department}
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      {activeRev ? (
                        <span
                          className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                            getScoreTier(activeRev.overall_score).badgeClass
                          }`}
                        >
                          {activeRev.overall_score.toFixed(1)}/5
                        </span>
                      ) : (
                        <span className="inline-block rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                          Pending
                        </span>
                      )}
                      {latestRev && !activeRev && (
                        <div className="mt-0.5 text-[10px] tabular-nums text-stone-400">
                          Prev {latestRev.overall_score.toFixed(1)}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}

              {filteredEmployees.length === 0 && (
                <p className="px-4 py-10 text-center text-xs text-stone-500">
                  No team members match the current filters.
                </p>
              )}
            </div>
          </aside>

          {/* Detail Column: Check-In Studio & History */}
          <section
            className={`min-w-0 lg:col-span-7 lg:block ${
              mobileDetailOpen ? "block" : "hidden"
            }`}
          >
            {selectedEmployee && (
              <div className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-2xs sm:p-6">
                {/* Mobile Back Bar */}
                <div className="mb-4 flex items-center justify-between border-b border-stone-100 pb-3 lg:hidden">
                  <button
                    type="button"
                    onClick={() => setMobileDetailOpen(false)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-700 hover:text-stone-900"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    All Team Members ({filteredEmployees.length})
                  </button>
                  <span className="text-[11px] text-stone-400">
                    {formatMonthLabel(activeMonth)}
                  </span>
                </div>

                {/* Employee Studio Header */}
                <div className="mb-5 flex flex-col gap-4 border-b border-stone-200/80 pb-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-teal-900 text-sm font-semibold text-white">
                      {selectedEmployee.avatar_initials}
                    </div>
                    <div>
                      <h2 className="text-base font-semibold text-stone-900">
                        {selectedEmployee.name}
                      </h2>
                      <p className="text-xs text-stone-500">
                        {selectedEmployee.title} · {selectedEmployee.department}
                      </p>
                    </div>
                  </div>

                  <div className="inline-flex self-start rounded-xl border border-stone-200 bg-stone-50 p-1">
                    <button
                      type="button"
                      onClick={() => setDetailTab("review")}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        detailTab === "review"
                          ? "bg-white text-stone-900 shadow-2xs"
                          : "text-stone-500 hover:text-stone-900"
                      }`}
                    >
                      <MessageSquareText className="h-3.5 w-3.5" />
                      {formatMonthLabel(activeMonth)}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDetailTab("timeline")}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        detailTab === "timeline"
                          ? "bg-white text-stone-900 shadow-2xs"
                          : "text-stone-500 hover:text-stone-900"
                      }`}
                    >
                      <History className="h-3.5 w-3.5" />
                      History &amp; Trend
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
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200/80 bg-stone-50/70 px-4 py-3">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-stone-600">
                        <span>
                          Cycle:{" "}
                          <strong className="text-stone-900">
                            {formatMonthLabel(activeMonth)}
                          </strong>
                        </span>
                        {monthReviewsByEmployee[selectedEmployee.id] ? (
                          <span className="rounded-full border border-teal-200 bg-teal-50 px-2 py-0.5 text-[10px] font-medium text-teal-800">
                            Updating existing review
                          </span>
                        ) : (
                          <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-800">
                            New review
                          </span>
                        )}
                      </div>
                      <div className="text-sm font-semibold tabular-nums text-stone-900">
                        Overall {draftOverall.toFixed(2)} / 5
                      </div>
                    </div>

                    <div className="space-y-2.5">
                      <ScoreRow
                        label="Output Quality"
                        value={outputQuality}
                        onChange={setOutputQuality}
                      />
                      <ScoreRow
                        label="Attendance"
                        value={attendance}
                        onChange={setAttendance}
                      />
                      <ScoreRow
                        label="Teamwork"
                        value={teamwork}
                        onChange={setTeamwork}
                      />
                    </div>

                    {hasLowScore && !aiAnalysis && (
                      <div className="flex items-center gap-2 rounded-xl border border-amber-200/80 bg-amber-50/60 px-3.5 py-2.5 text-xs text-amber-900">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                        <span>
                          Low score selected — use{" "}
                          <strong>AI Check &amp; Improve Feedback</strong> below
                          to verify comment tone and generate 30-day coaching
                          actions.
                        </span>
                      </div>
                    )}

                    <div>
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <label
                          htmlFor="review-comment"
                          className="text-xs font-semibold text-stone-800"
                        >
                          Written Feedback
                        </label>
                        <button
                          type="button"
                          onClick={handleAnalyzeFeedback}
                          disabled={analyzing}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 transition hover:border-stone-900 hover:bg-stone-50 disabled:opacity-50"
                        >
                          {analyzing ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              Checking...
                            </>
                          ) : (
                            <>
                              <CrystalAiIcon className="h-3.5 w-3.5 text-teal-700" />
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
                        placeholder={`Describe ${selectedEmployee.name}'s concrete deliverables, reliability, and collaboration in ${formatMonthLabel(activeMonth)}...`}
                        className="w-full rounded-xl border border-stone-200 bg-white p-3.5 text-sm text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/10"
                      />
                    </div>

                    {analyzeError && (
                      <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
                        {analyzeError}
                      </div>
                    )}

                    {/* AI Feedback Guardrail Panel */}
                    {aiAnalysis && (
                      <div className="space-y-3.5 rounded-2xl border border-stone-200 border-l-4 border-l-teal-700 bg-stone-50/70 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            {aiAnalysis.consistency_status === "aligned" && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-xs font-medium text-teal-800">
                                <Check className="h-3.5 w-3.5" />
                                Scores &amp; Comment Aligned
                              </span>
                            )}
                            {aiAnalysis.consistency_status === "warning" && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800">
                                <AlertTriangle className="h-3.5 w-3.5" />
                                Needs Nuance
                              </span>
                            )}
                            {aiAnalysis.consistency_status === "mismatch" && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-800">
                                <AlertTriangle className="h-3.5 w-3.5" />
                                Score / Comment Mismatch
                              </span>
                            )}
                            <span className="rounded-full border border-stone-200 bg-white px-2.5 py-0.5 text-xs font-medium tabular-nums text-stone-700">
                              Specificity {aiAnalysis.specificity_score}/10
                            </span>
                          </div>

                          <span className="text-[11px] text-stone-400">
                            {aiAnalysis.notice
                              ? aiAnalysis.notice
                              : aiAnalysis.source === "gemini"
                              ? "Gemini AI Coach"
                              : "Local Heuristic"}
                          </span>
                        </div>

                        <p className="text-xs leading-relaxed text-stone-700">
                          {aiAnalysis.consistency_reason}
                        </p>

                        {aiAnalysis.missing_context.length > 0 && (
                          <div className="text-xs text-stone-600">
                            <span className="font-semibold text-stone-800">
                              Add specificity:{" "}
                            </span>
                            {aiAnalysis.missing_context.join(" · ")}
                          </div>
                        )}

                        <div className="rounded-xl border border-stone-200 bg-white p-3.5">
                          <div className="mb-1.5 flex items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-teal-800">
                              Suggested Calibrated Rewrite
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setComment(aiAnalysis.suggested_rewrite)
                              }
                              className="rounded-lg bg-[#141413] px-2.5 py-1 text-[11px] font-medium text-white transition hover:bg-stone-800"
                            >
                              Use Rewrite
                            </button>
                          </div>
                          <p className="text-xs leading-relaxed text-stone-700">
                            {aiAnalysis.suggested_rewrite}
                          </p>
                        </div>

                        {aiAnalysis.improvement_actions.length > 0 && (
                          <div className="rounded-xl border border-amber-200/80 bg-amber-50/50 p-3">
                            <div className="mb-1 text-[11px] font-semibold text-amber-900">
                              Suggested 30-Day Coaching Actions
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
                        className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-xs font-medium ${
                          saveBanner.type === "success"
                            ? "border-teal-200 bg-teal-50 text-teal-900"
                            : "border-rose-200 bg-rose-50 text-rose-700"
                        }`}
                      >
                        <span>{saveBanner.text}</span>
                        {saveBanner.type === "success" && nextPendingEmployee && (
                          <button
                            type="button"
                            onClick={() =>
                              handleSelectEmployee(nextPendingEmployee.id)
                            }
                            className="rounded-lg bg-teal-900 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-teal-800"
                          >
                            Next Pending: {nextPendingEmployee.name} →
                          </button>
                        )}
                      </div>
                    )}

                    <div className="flex items-center justify-end border-t border-stone-100 pt-4">
                      <button
                        type="submit"
                        disabled={saving || comment.trim().length < 5}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#141413] px-5 py-2.5 text-sm font-medium text-white transition hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                      >
                        {saving ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Saving...
                          </>
                        ) : (
                          <>
                            <Check className="h-4 w-4" />
                            Submit Monthly Review
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
