import { NextRequest, NextResponse } from "next/server";
import { getBootstrapData } from "@/lib/data-service";
import { formatMonthLabel } from "@/lib/formatters";
import { generateGeminiJson, parseGeminiError } from "@/lib/gemini";
import { Review, TeamMember, TrendSummaryResult } from "@/lib/types";

function buildHeuristicTrend(
  employee: TeamMember,
  reviews: Review[]
): TrendSummaryResult {
  const ordered = [...reviews]
    .sort((a, b) => a.review_month.localeCompare(b.review_month))
    .slice(-4);

  if (ordered.length === 0) {
    return {
      source: "heuristic",
      employee_id: employee.id,
      headline: "No check-ins recorded yet",
      trend_direction: "insufficient_data",
      summary_paragraph: `${employee.name} does not have monthly check-ins yet. Once the first review is logged, performance trends will appear here.`,
      key_highlights: [],
      coaching_actions: [],
    };
  }

  const first = ordered[0];
  const latest = ordered[ordered.length - 1];
  const delta = Number((latest.overall_score - first.overall_score).toFixed(2));

  let trend_direction: TrendSummaryResult["trend_direction"] = "steady";
  if (ordered.length < 2) trend_direction = "insufficient_data";
  else if (delta >= 0.35) trend_direction = "improving";
  else if (delta <= -0.35) trend_direction = "declining";

  const avgAll = Number(
    (
      ordered.reduce((sum, r) => sum + r.overall_score, 0) / ordered.length
    ).toFixed(2)
  );

  const headline =
    trend_direction === "improving"
      ? `Upward momentum (+${delta.toFixed(1)} over ${ordered.length} months)`
      : trend_direction === "declining"
      ? `Needs attention (${delta.toFixed(1)} drop since ${formatMonthLabel(first.review_month)})`
      : `Consistent ${avgAll}/5 performance across ${ordered.length} months`;

  const coaching_actions: string[] = [];
  if (latest.output_quality <= 3) {
    coaching_actions.push(
      "Pair on mid-month deliverable reviews to catch quality or scope gaps before month-end."
    );
  }
  if (latest.attendance <= 3) {
    coaching_actions.push(
      "Establish predictable morning check-in routines and advance notice for schedule shifts."
    );
  }
  if (latest.teamwork <= 3) {
    coaching_actions.push(
      "Introduce structured async status updates and clearer handoff checklists with peers."
    );
  }
  if (coaching_actions.length === 0) {
    coaching_actions.push(
      "Maintain strong execution and look for cross-team mentoring or process ownership opportunities."
    );
  }

  return {
    source: "heuristic",
    employee_id: employee.id,
    headline,
    trend_direction,
    summary_paragraph: `Across ${ordered.length} check-ins from ${formatMonthLabel(
      first.review_month
    )} to ${formatMonthLabel(latest.review_month)}, ${
      employee.name
    } averaged ${avgAll}/5 overall, moving from ${first.overall_score}/5 to ${
      latest.overall_score
    }/5. Most recent manager feedback highlights: "${latest.comment}"`,
    key_highlights: ordered.map(
      (r) =>
        `${formatMonthLabel(r.review_month)}: ${r.overall_score}/5 (Output ${r.output_quality}, Attendance ${r.attendance}, Teamwork ${r.teamwork})`
    ),
    coaching_actions,
  };
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const employeeId =
      typeof body.employeeId === "string" ? body.employeeId.trim() : "";

    if (!employeeId) {
      return NextResponse.json(
        { error: "employeeId is required." },
        { status: 400 }
      );
    }

    const { members, reviews } = await getBootstrapData();
    const employee = members.find((m) => m.id === employeeId);
    if (!employee) {
      return NextResponse.json(
        { error: "Employee not found." },
        { status: 404 }
      );
    }

    const employeeReviews = reviews
      .filter((r) => r.employee_id === employeeId)
      .sort((a, b) => a.review_month.localeCompare(b.review_month))
      .slice(-4);

    if (employeeReviews.length === 0) {
      return NextResponse.json(buildHeuristicTrend(employee, []));
    }

    const systemInstruction = `You are a thoughtful HR & Performance Coach at Crystal Group.
Summarize an employee's recent monthly check-ins (3-4 months) in plain, clear English.
Cite concrete score changes and feedback themes. If any recent dimension is <= 3 or trending down, give practical, supportive improvement actions.
Return valid JSON matching this exact shape:
{
  "headline": "short 6-10 word summary headline",
  "trend_direction": "improving" | "steady" | "declining" | "insufficient_data",
  "summary_paragraph": "2-3 sentence plain-English narrative of their trajectory",
  "key_highlights": string[] (2-3 concise bullet points),
  "coaching_actions": string[] (2-3 concrete next steps for the next 30 days)
}`;

    const prompt = JSON.stringify(
      {
        employee: {
          name: employee.name,
          title: employee.title,
          department: employee.department,
        },
        monthly_reviews: employeeReviews.map((r) => ({
          month: r.review_month,
          output_quality: r.output_quality,
          attendance: r.attendance,
          teamwork: r.teamwork,
          overall_score: r.overall_score,
          comment: r.comment,
        })),
      },
      null,
      2
    );

    let geminiResult: Omit<TrendSummaryResult, "source" | "employee_id"> | null =
      null;
    try {
      geminiResult = await generateGeminiJson<
        Omit<TrendSummaryResult, "source" | "employee_id">
      >(prompt, systemInstruction);
    } catch (aiErr) {
      const info = parseGeminiError(aiErr);
      if (info.isTransientOutage) {
        return NextResponse.json({
          ...buildHeuristicTrend(employee, employeeReviews),
          notice:
            "Gemini API is temporarily busy (503). Showing local trend summary.",
        } satisfies TrendSummaryResult);
      }
      return NextResponse.json({ error: info.message }, { status: 502 });
    }

    if (!geminiResult) {
      return NextResponse.json(buildHeuristicTrend(employee, employeeReviews));
    }

    return NextResponse.json({
      source: "gemini",
      employee_id: employee.id,
      ...geminiResult,
    } satisfies TrendSummaryResult);
  } catch (error) {
    const { message } = parseGeminiError(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
