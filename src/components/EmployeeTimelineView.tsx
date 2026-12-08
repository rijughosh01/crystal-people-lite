"use client";

import { useMemo, useState } from "react";
import {
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  Lightbulb,
  Loader2,
  Minus,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import {
  formatMonthLabel,
  formatTimestamp,
  getScoreTier,
} from "@/lib/formatters";
import { Review, TeamMember, TrendSummaryResult } from "@/lib/types";

interface EmployeeTimelineViewProps {
  employee: TeamMember;
  reviews: Review[];
  membersById: Record<string, TeamMember>;
  compact?: boolean;
}

function ScoreTrendChart({ reviews }: { reviews: Review[] }) {
  const ordered = useMemo(
    () =>
      [...reviews].sort((a, b) =>
        a.review_month.localeCompare(b.review_month)
      ),
    [reviews]
  );

  if (ordered.length === 0) {
    return (
      <div className="flex h-40 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-xs text-slate-500">
        No monthly reviews recorded yet to plot a trend.
      </div>
    );
  }

  const width = 560;
  const height = 180;
  const padLeft = 34;
  const padRight = 24;
  const padTop = 20;
  const padBottom = 34;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  const xFor = (idx: number) =>
    ordered.length === 1
      ? padLeft + chartW / 2
      : padLeft + (idx / (ordered.length - 1)) * chartW;
  const yFor = (score: number) =>
    padTop + ((5 - score) / 4) * chartH;

  const overallPath = ordered
    .map(
      (r, idx) =>
        `${idx === 0 ? "M" : "L"} ${xFor(idx).toFixed(1)} ${yFor(r.overall_score).toFixed(1)}`
    )
    .join(" ");

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-44 w-full min-w-[340px]"
        role="img"
        aria-label="Monthly performance score trend chart"
      >
        {[1, 2, 3, 4, 5].map((tick) => {
          const y = yFor(tick);
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="#e2e8f0"
                strokeDasharray={tick === 3 ? "3 3" : undefined}
                strokeWidth="1"
              />
              <text
                x={padLeft - 10}
                y={y + 4}
                textAnchor="end"
                className="fill-slate-400 text-[10px]"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {ordered.length > 1 && (
          <path
            d={overallPath}
            fill="none"
            stroke="#4f46e5"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {ordered.map((r, idx) => {
          const cx = xFor(idx);
          const cy = yFor(r.overall_score);
          return (
            <g key={r.id}>
              <circle
                cx={cx}
                cy={cy}
                r="5.5"
                fill="#ffffff"
                stroke="#4f46e5"
                strokeWidth="2.5"
              />
              <text
                x={cx}
                y={cy - 10}
                textAnchor="middle"
                className="fill-slate-800 text-[11px] font-semibold"
              >
                {r.overall_score.toFixed(1)}
              </text>
              <text
                x={cx}
                y={height - 10}
                textAnchor="middle"
                className="fill-slate-500 text-[11px]"
              >
                {formatMonthLabel(r.review_month)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function EmployeeTimelineView({
  employee,
  reviews,
  membersById,
  compact = false,
}: EmployeeTimelineViewProps) {
  const [trendsByEmployee, setTrendsByEmployee] = useState<
    Record<string, TrendSummaryResult>
  >({});
  const [trendLoading, setTrendLoading] = useState(false);
  const [trendError, setTrendError] = useState<{
    employeeId: string;
    message: string;
  } | null>(null);

  const employeeReviews = useMemo(
    () =>
      reviews
        .filter((r) => r.employee_id === employee.id)
        .sort((a, b) => b.review_month.localeCompare(a.review_month)),
    [reviews, employee.id]
  );

  const trend = trendsByEmployee[employee.id] ?? null;
  const activeTrendError =
    trendError?.employeeId === employee.id ? trendError.message : null;

  const stats = useMemo(() => {
    if (employeeReviews.length === 0) {
      return {
        latest: null as Review | null,
        avgOverall: 0,
        avgOutput: 0,
        avgAttendance: 0,
        avgTeamwork: 0,
      };
    }

    const count = employeeReviews.length;
    const sumOverall = employeeReviews.reduce((s, r) => s + r.overall_score, 0);
    const sumOutput = employeeReviews.reduce((s, r) => s + r.output_quality, 0);
    const sumAttendance = employeeReviews.reduce((s, r) => s + r.attendance, 0);
    const sumTeamwork = employeeReviews.reduce((s, r) => s + r.teamwork, 0);

    return {
      latest: employeeReviews[0],
      avgOverall: Number((sumOverall / count).toFixed(2)),
      avgOutput: Number((sumOutput / count).toFixed(2)),
      avgAttendance: Number((sumAttendance / count).toFixed(2)),
      avgTeamwork: Number((sumTeamwork / count).toFixed(2)),
    };
  }, [employeeReviews]);

  async function handleGenerateTrend() {
    setTrendLoading(true);
    setTrendError(null);
    try {
      const res = await fetch("/api/ai/trend-summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ employeeId: employee.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not generate trend summary.");
      }
      setTrendsByEmployee((prev) => ({
        ...prev,
        [employee.id]: data as TrendSummaryResult,
      }));
    } catch (err) {
      setTrendError({
        employeeId: employee.id,
        message:
          err instanceof Error ? err.message : "Failed to summarize trend.",
      });
    } finally {
      setTrendLoading(false);
    }
  }

  const latestTier = stats.latest ? getScoreTier(stats.latest.overall_score) : null;

  return (
    <div className={compact ? "space-y-5" : "mx-auto max-w-5xl space-y-6"}>
      {/* Employee Header & Summary Cards */}
      {!compact && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-600 text-lg font-bold text-white shadow-sm">
              {employee.avatar_initials}
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                {employee.name}
              </h1>
              <p className="text-sm text-slate-500">
                {employee.title} · {employee.department}
              </p>
            </div>
          </div>

          {stats.latest && latestTier && (
            <div className="flex items-center gap-3">
              <div className="text-right">
                <div className="text-xs font-medium text-slate-500">
                  Latest ({formatMonthLabel(stats.latest.review_month)})
                </div>
                <div className="text-2xl font-bold text-slate-900">
                  {stats.latest.overall_score.toFixed(2)}
                  <span className="text-sm font-normal text-slate-400">
                    /5
                  </span>
                </div>
              </div>
              <span
                className={`rounded-full border px-3 py-1 text-xs font-semibold ${latestTier.badgeClass}`}
              >
                {latestTier.label}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Dimension Averages + Trend Chart */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Performance Snapshot
            </h2>
            <span className="text-xs text-slate-500">
              {employeeReviews.length} check-in
              {employeeReviews.length === 1 ? "" : "s"}
            </span>
          </div>

          {employeeReviews.length === 0 ? (
            <p className="text-sm text-slate-500">
              No monthly check-ins have been submitted yet.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="flex items-baseline justify-between rounded-xl bg-slate-50 px-4 py-3">
                <span className="text-xs font-medium text-slate-600">
                  Average Overall Score
                </span>
                <span className="text-xl font-bold text-indigo-700">
                  {stats.avgOverall.toFixed(2)} / 5
                </span>
              </div>

              {[
                { label: "Output Quality", val: stats.avgOutput },
                { label: "Attendance", val: stats.avgAttendance },
                { label: "Teamwork", val: stats.avgTeamwork },
              ].map((dim) => {
                const tier = getScoreTier(dim.val);
                return (
                  <div key={dim.label} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700">
                        {dim.label}
                      </span>
                      <span className="font-semibold text-slate-900">
                        {dim.val.toFixed(1)} / 5
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full transition-all ${tier.barClass}`}
                        style={{ width: `${(dim.val / 5) * 100}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Monthly Score Trajectory
            </h2>
            <span className="text-xs text-slate-400">1.0 – 5.0 scale</span>
          </div>
          <ScoreTrendChart reviews={employeeReviews} />
        </div>
      </div>

      {/* AI 3-Month Trend & Coaching Insights */}
      <div className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50/60 via-white to-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                AI 3-Month Trend &amp; Growth Summary
              </h2>
              <p className="text-xs text-slate-500">
                Plain-English synthesis of score shifts, feedback themes, and
                next steps
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleGenerateTrend}
            disabled={trendLoading || employeeReviews.length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {trendLoading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Analyzing History...
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" />
                {trend ? "Refresh AI Summary" : "Summarize 3-Month Trend"}
              </>
            )}
          </button>
        </div>

        {activeTrendError && (
          <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {activeTrendError}
          </p>
        )}

        {trend && (
          <div className="mt-4 space-y-4 border-t border-indigo-100 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {trend.trend_direction === "improving" && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                    <TrendingUp className="h-3.5 w-3.5" />
                    Improving
                  </span>
                )}
                {trend.trend_direction === "declining" && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
                    <TrendingDown className="h-3.5 w-3.5" />
                    Declining
                  </span>
                )}
                {trend.trend_direction === "steady" && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-semibold text-sky-800">
                    <Minus className="h-3.5 w-3.5" />
                    Steady
                  </span>
                )}
                <h3 className="text-sm font-semibold text-slate-900">
                  {trend.headline}
                </h3>
              </div>

              <span className="text-[11px] font-medium text-slate-400">
                {trend.notice
                  ? trend.notice
                  : trend.source === "gemini"
                  ? "Generated by Gemini AI"
                  : "Preview Heuristic (add GEMINI_API_KEY for live Gemini)"}
              </span>
            </div>

            <p className="text-sm leading-relaxed text-slate-700">
              {trend.summary_paragraph}
            </p>

            <div className="grid gap-4 sm:grid-cols-2">
              {trend.key_highlights.length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                  <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                    <Award className="h-3.5 w-3.5 text-indigo-600" />
                    Key Highlights
                  </div>
                  <ul className="space-y-1.5 text-xs text-slate-600">
                    {trend.key_highlights.map((item, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {trend.coaching_actions.length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                  <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                    <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
                    Recommended Next Steps
                  </div>
                  <ul className="space-y-1.5 text-xs text-slate-600">
                    {trend.coaching_actions.map((item, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Feedback Timeline */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">
            Monthly Check-In Timeline
          </h2>
          <span className="text-xs text-slate-500">Newest first</span>
        </div>

        {employeeReviews.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">
            No monthly check-ins yet.
          </p>
        ) : (
          <div className="relative space-y-6 pl-6 before:absolute before:bottom-2 before:left-[9px] before:top-2 before:w-0.5 before:bg-slate-200">
            {employeeReviews.map((review) => {
              const tier = getScoreTier(review.overall_score);
              const reviewer = membersById[review.manager_id];

              return (
                <div key={review.id} className="relative">
                  <span className="absolute -left-6 top-1.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-indigo-600 bg-white">
                    <span className="h-2 w-2 rounded-full bg-indigo-600" />
                  </span>

                  <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 transition hover:border-slate-300 hover:bg-white">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white">
                          <Calendar className="h-3 w-3" />
                          {formatMonthLabel(review.review_month)}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                          <Clock className="h-3 w-3" />
                          Logged {formatTimestamp(review.created_at)}
                        </span>
                        {reviewer && (
                          <span className="text-xs text-slate-500">
                            · by{" "}
                            <span className="font-medium text-slate-700">
                              {reviewer.name}
                            </span>
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">
                          {review.overall_score.toFixed(2)}/5
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${tier.badgeClass}`}
                        >
                          {tier.label}
                        </span>
                      </div>
                    </div>

                    <div className="mb-3 grid grid-cols-3 gap-2">
                      {[
                        { label: "Output Quality", score: review.output_quality },
                        { label: "Attendance", score: review.attendance },
                        { label: "Teamwork", score: review.teamwork },
                      ].map((d) => (
                        <div
                          key={d.label}
                          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                        >
                          <div className="text-[11px] text-slate-500">
                            {d.label}
                          </div>
                          <div className="mt-0.5 font-semibold text-slate-900">
                            {d.score} / 5
                          </div>
                        </div>
                      ))}
                    </div>

                    <p className="text-sm leading-relaxed text-slate-700">
                      &ldquo;{review.comment}&rdquo;
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
