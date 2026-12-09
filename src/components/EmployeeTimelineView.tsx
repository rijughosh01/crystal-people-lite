"use client";

import { useMemo, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Check,
  Loader2,
  Minus,
} from "lucide-react";
import { CrystalAiIcon } from "./TopBar";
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
  const [hoveredMonth, setHoveredMonth] = useState<string | null>(null);

  if (ordered.length === 0) {
    return (
      <div className="flex h-44 items-center justify-center rounded-xl border border-dashed border-stone-200 bg-stone-50 text-xs text-stone-500">
        No monthly reviews recorded yet to plot a trend.
      </div>
    );
  }

  const activePoint =
    ordered.find((r) => r.review_month === hoveredMonth) ??
    ordered[ordered.length - 1];

  const width = 560;
  const height = 190;
  const padLeft = 30;
  const padRight = 24;
  const padTop = 22;
  const padBottom = 34;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  const xFor = (idx: number) =>
    ordered.length === 1
      ? padLeft + chartW / 2
      : padLeft + (idx / (ordered.length - 1)) * chartW;
  const yFor = (score: number) => padTop + ((5 - score) / 4) * chartH;

  const points = ordered.map((r, idx) => ({
    x: xFor(idx),
    y: yFor(r.overall_score),
    review: r,
  }));

  const linePath = points
    .map(
      (p, idx) =>
        `${idx === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`
    )
    .join(" ");

  const baselineY = yFor(1);
  const areaPath =
    points.length > 1
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${baselineY.toFixed(1)} L ${points[0].x.toFixed(1)} ${baselineY.toFixed(1)} Z`
      : "";

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-44 w-full min-w-[300px] sm:h-48"
        role="img"
        aria-label="Monthly performance score trend chart"
      >
        <defs>
          <linearGradient id="cpAreaFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0f766e" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#0f766e" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {[1, 2, 3, 4, 5].map((tick) => {
          const y = yFor(tick);
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="#e7e5e4"
                strokeDasharray={tick === 3 ? "4 4" : undefined}
                strokeWidth="1"
              />
              <text
                x={padLeft - 10}
                y={y + 3.5}
                textAnchor="end"
                className="fill-stone-400 text-[10px] tabular-nums"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {areaPath && <path d={areaPath} fill="url(#cpAreaFill)" />}

        {points.length > 1 && (
          <path
            d={linePath}
            fill="none"
            stroke="#0f766e"
            strokeWidth="2.25"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {points.map((p) => {
          const isActive = activePoint?.id === p.review.id;
          return (
            <g
              key={p.review.id}
              onMouseEnter={() => setHoveredMonth(p.review.review_month)}
              onClick={() => setHoveredMonth(p.review.review_month)}
              className="cursor-pointer"
            >
              <circle cx={p.x} cy={p.y} r="14" fill="transparent" />
              <circle
                cx={p.x}
                cy={p.y}
                r={isActive ? "5.5" : "4.5"}
                fill={isActive ? "#0f766e" : "#ffffff"}
                stroke="#0f766e"
                strokeWidth="2.25"
              />
              <text
                x={p.x}
                y={p.y - 11}
                textAnchor="middle"
                className="fill-stone-900 text-[11px] font-semibold tabular-nums"
              >
                {p.review.overall_score.toFixed(1)}
              </text>
              <text
                x={p.x}
                y={height - 10}
                textAnchor="middle"
                className={`text-[11px] ${
                  isActive ? "fill-stone-900 font-semibold" : "fill-stone-500"
                }`}
              >
                {formatMonthLabel(p.review.review_month)}
              </text>
            </g>
          );
        })}
      </svg>

      {activePoint && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-2.5 text-xs text-stone-500">
          <span className="font-medium text-stone-700">
            {formatMonthLabel(activePoint.review_month)} breakdown:
          </span>
          <div className="flex flex-wrap items-center gap-3 tabular-nums">
            <span>
              Output{" "}
              <strong className="text-stone-900">
                {activePoint.output_quality}/5
              </strong>
            </span>
            <span>
              Attendance{" "}
              <strong className="text-stone-900">
                {activePoint.attendance}/5
              </strong>
            </span>
            <span>
              Teamwork{" "}
              <strong className="text-stone-900">
                {activePoint.teamwork}/5
              </strong>
            </span>
          </div>
        </div>
      )}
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

  const latestTier = stats.latest
    ? getScoreTier(stats.latest.overall_score)
    : null;

  return (
    <div className={compact ? "space-y-6" : "mx-auto max-w-5xl space-y-6"}>
      {/* Standalone Employee Header */}
      {!compact && (
        <section className="flex flex-col justify-between gap-4 rounded-2xl border border-stone-200/90 bg-white p-5 shadow-2xs sm:flex-row sm:items-center sm:p-6">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-teal-900 text-base font-semibold text-white sm:h-14 sm:w-14">
              {employee.avatar_initials}
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-stone-900 sm:text-xl">
                {employee.name}
              </h1>
              <p className="text-xs text-stone-500 sm:text-sm">
                {employee.title} · {employee.department}
              </p>
            </div>
          </div>

          {stats.latest && latestTier && (
            <div className="flex items-center justify-between gap-4 border-t border-stone-100 pt-3 sm:justify-end sm:border-t-0 sm:pt-0">
              <div className="sm:text-right">
                <div className="text-[11px] font-medium uppercase tracking-wider text-stone-400">
                  Latest · {formatMonthLabel(stats.latest.review_month)}
                </div>
                <div className="mt-0.5 text-2xl font-semibold tabular-nums text-stone-900">
                  {stats.latest.overall_score.toFixed(2)}
                  <span className="text-sm font-normal text-stone-400">
                    /5
                  </span>
                </div>
              </div>
              <span
                className={`rounded-full border px-3 py-1 text-xs font-medium ${latestTier.badgeClass}`}
              >
                {latestTier.label}
              </span>
            </div>
          )}
        </section>
      )}

      {/* Snapshot & Trajectory Split */}
      <section className="grid gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-2xs lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-stone-900">
              Dimension Breakdown
            </h2>
            <span className="text-xs tabular-nums text-stone-500">
              {employeeReviews.length} check-in
              {employeeReviews.length === 1 ? "" : "s"}
            </span>
          </div>

          {employeeReviews.length === 0 ? (
            <p className="text-sm text-stone-500">
              No monthly check-ins have been submitted yet.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="flex items-baseline justify-between border-b border-stone-100 pb-3">
                <span className="text-xs font-medium text-stone-500">
                  Overall Average
                </span>
                <span className="text-xl font-semibold tabular-nums text-stone-900">
                  {stats.avgOverall.toFixed(2)}
                  <span className="text-xs font-normal text-stone-400">
                    {" "}
                    / 5.0
                  </span>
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
                      <span className="font-medium text-stone-700">
                        {dim.label}
                      </span>
                      <span className="font-semibold tabular-nums text-stone-900">
                        {dim.val.toFixed(1)}
                        <span className="font-normal text-stone-400">/5</span>
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-100">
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

        <div className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-2xs lg:col-span-7">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-stone-900">
              Score Trajectory
            </h2>
            <span className="text-xs text-stone-400">Monthly overall</span>
          </div>
          <ScoreTrendChart reviews={employeeReviews} />
        </div>
      </section>

      {/* Editorial AI Trend Summary */}
      <section className="rounded-2xl border border-stone-200/90 border-l-4 border-l-teal-700 bg-white p-5 shadow-2xs">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <CrystalAiIcon className="h-4 w-4 text-teal-700" />
              <h2 className="text-sm font-semibold text-stone-900">
                3-Month Trend &amp; Coaching Summary
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-stone-500">
              Plain-English synthesis of score trajectory, themes, and concrete
              next steps.
            </p>
          </div>

          <button
            type="button"
            onClick={handleGenerateTrend}
            disabled={trendLoading || employeeReviews.length === 0}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#141413] px-4 py-2 text-xs font-medium text-white transition hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {trendLoading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Analyzing...
              </>
            ) : (
              <>
                <CrystalAiIcon className="h-3.5 w-3.5" />
                {trend ? "Refresh Summary" : "Summarize 3-Month Trend"}
              </>
            )}
          </button>
        </div>

        {activeTrendError && (
          <p className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
            {activeTrendError}
          </p>
        )}

        {trend && (
          <div className="mt-4 space-y-4 border-t border-stone-100 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {trend.trend_direction === "improving" && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-xs font-medium text-teal-800">
                    <ArrowUpRight className="h-3.5 w-3.5" />
                    Improving
                  </span>
                )}
                {trend.trend_direction === "declining" && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-800">
                    <ArrowDownRight className="h-3.5 w-3.5" />
                    Declining
                  </span>
                )}
                {trend.trend_direction === "steady" && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-xs font-medium text-sky-800">
                    <Minus className="h-3.5 w-3.5" />
                    Steady
                  </span>
                )}
                <h3 className="text-sm font-semibold text-stone-900">
                  {trend.headline}
                </h3>
              </div>

              <span className="text-[11px] text-stone-400">
                {trend.notice
                  ? trend.notice
                  : trend.source === "gemini"
                  ? "Gemini AI"
                  : "Local Heuristic"}
              </span>
            </div>

            <p className="text-sm leading-relaxed text-stone-700">
              {trend.summary_paragraph}
            </p>

            <div className="grid gap-4 sm:grid-cols-2">
              {trend.key_highlights.length > 0 && (
                <div className="rounded-xl border border-stone-200/80 bg-stone-50/70 p-4">
                  <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                    Key Highlights
                  </div>
                  <ul className="space-y-1.5 text-xs text-stone-700">
                    {trend.key_highlights.map((item, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-700" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {trend.coaching_actions.length > 0 && (
                <div className="rounded-xl border border-stone-200/80 bg-stone-50/70 p-4">
                  <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                    Recommended Next Steps
                  </div>
                  <ul className="space-y-1.5 text-xs text-stone-700">
                    {trend.coaching_actions.map((item, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-stone-700" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Chronological Feedback Log */}
      <section className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-2xs">
        <div className="mb-4 flex items-center justify-between border-b border-stone-100 pb-3">
          <h2 className="text-sm font-semibold text-stone-900">
            Check-In History
          </h2>
          <span className="text-xs text-stone-400">Newest first</span>
        </div>

        {employeeReviews.length === 0 ? (
          <p className="py-6 text-center text-sm text-stone-500">
            No monthly check-ins yet.
          </p>
        ) : (
          <div className="divide-y divide-stone-100">
            {employeeReviews.map((review) => {
              const tier = getScoreTier(review.overall_score);
              const reviewer = membersById[review.manager_id];

              return (
                <article
                  key={review.id}
                  className="grid gap-3 py-5 first:pt-1 last:pb-1 md:grid-cols-[155px_1fr] md:gap-6"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 md:block">
                    <div>
                      <div className="text-sm font-semibold text-stone-900">
                        {formatMonthLabel(review.review_month)}
                      </div>
                      <div className="mt-0.5 text-xs text-stone-400">
                        {formatTimestamp(review.created_at)}
                      </div>
                    </div>
                    {reviewer && (
                      <div className="text-xs text-stone-500 md:mt-2">
                        by {reviewer.name}
                      </div>
                    )}
                  </div>

                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-stone-600">
                          Output{" "}
                          <strong className="tabular-nums text-stone-900">
                            {review.output_quality}/5
                          </strong>
                        </span>
                        <span className="rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-stone-600">
                          Attendance{" "}
                          <strong className="tabular-nums text-stone-900">
                            {review.attendance}/5
                          </strong>
                        </span>
                        <span className="rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-stone-600">
                          Teamwork{" "}
                          <strong className="tabular-nums text-stone-900">
                            {review.teamwork}/5
                          </strong>
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold tabular-nums text-stone-900">
                          {review.overall_score.toFixed(2)}/5
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${tier.badgeClass}`}
                        >
                          {tier.label}
                        </span>
                      </div>
                    </div>

                    <p className="text-sm leading-relaxed text-stone-700">
                      {review.comment}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
