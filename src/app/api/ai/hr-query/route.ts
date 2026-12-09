import { NextRequest, NextResponse } from "next/server";
import { getBootstrapData } from "@/lib/data-service";
import { formatMonthLabel, getCurrentMonthKey } from "@/lib/formatters";
import { generateGeminiJson, parseGeminiError } from "@/lib/gemini";
import { HrQueryResult, Review, TeamMember } from "@/lib/types";

function buildHeuristicHrAnswer(
  question: string,
  activeMonth: string,
  employees: TeamMember[],
  reviews: Review[]
): HrQueryResult {
  const lower = question.toLowerCase();
  const monthReviews = reviews.filter((r) => r.review_month === activeMonth);
  const reviewedIds = new Set(monthReviews.map((r) => r.employee_id));

  if (
    lower.includes("hasn't") ||
    lower.includes("not reviewed") ||
    lower.includes("not been reviewed") ||
    lower.includes("pending") ||
    lower.includes("missing") ||
    lower.includes("unreviewed") ||
    lower.includes("yet to be reviewed")
  ) {
    const pending = employees.filter((e) => !reviewedIds.has(e.id));
    return {
      source: "heuristic",
      answer:
        pending.length === 0
          ? `All ${employees.length} employees have been reviewed for ${formatMonthLabel(activeMonth)}.`
          : `${pending.length} of ${employees.length} employees have not been reviewed yet for ${formatMonthLabel(
              activeMonth
            )}: ${pending.map((p) => p.name).join(", ")}.`,
      matched_employees: pending.map((p) => ({
        id: p.id,
        name: p.name,
        department: p.department,
        detail: `Pending ${formatMonthLabel(activeMonth)} review (${p.title})`,
      })),
      follow_up_suggestions: [
        "Who needs coaching or has scores below 3.0?",
        "Who improved the most over the last 3 months?",
        "Compare department average scores this month",
      ],
    };
  }

  if (
    lower.includes("low") ||
    lower.includes("support") ||
    lower.includes("struggling") ||
    lower.includes("risk") ||
    lower.includes("declin") ||
    lower.includes("below")
  ) {
    const flagged = employees
      .map((emp) => {
        const empRevs = reviews
          .filter((r) => r.employee_id === emp.id)
          .sort((a, b) => a.review_month.localeCompare(b.review_month));
        const latest = empRevs[empRevs.length - 1];
        const prev = empRevs[empRevs.length - 2];
        const declining =
          latest && prev && latest.overall_score - prev.overall_score <= -0.5;
        const low = latest && latest.overall_score < 3.0;
        return { emp, latest, declining, low };
      })
      .filter((x) => x.low || x.declining);

    return {
      source: "heuristic",
      answer:
        flagged.length === 0
          ? "No employees are currently below 3.0 or showing a sharp decline."
          : `${flagged.length} team member(s) are flagged for coaching based on recent scores (< 3.0 or declining): ${flagged
              .map(
                (f) =>
                  `${f.emp.name} (${f.latest?.overall_score}/5 in ${formatMonthLabel(
                    f.latest?.review_month ?? activeMonth
                  )})`
              )
              .join(", ")}.`,
      matched_employees: flagged.map((f) => ({
        id: f.emp.id,
        name: f.emp.name,
        department: f.emp.department,
        detail: `Latest ${f.latest?.overall_score}/5 — ${f.latest?.comment.slice(0, 75)}...`,
      })),
      follow_up_suggestions: [
        "Who hasn't been reviewed this month?",
        "Who are our top performers this quarter?",
      ],
    };
  }

  if (lower.includes("improv") || lower.includes("growth")) {
    const movers = employees
      .map((emp) => {
        const empRevs = reviews
          .filter((r) => r.employee_id === emp.id)
          .sort((a, b) => a.review_month.localeCompare(b.review_month));
        if (empRevs.length < 2) return null;
        const first = empRevs[0];
        const latest = empRevs[empRevs.length - 1];
        const delta = Number(
          (latest.overall_score - first.overall_score).toFixed(2)
        );
        return { emp, first, latest, delta };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x && x.delta > 0.4))
      .sort((a, b) => b.delta - a.delta);

    return {
      source: "heuristic",
      answer:
        movers.length === 0
          ? "Scores have remained broadly steady across the team."
          : `Top growth over recent months: ${movers
              .slice(0, 4)
              .map(
                (m) =>
                  `${m.emp.name} (+${m.delta.toFixed(2)}, from ${m.first.overall_score} to ${m.latest.overall_score})`
              )
              .join("; ")}.`,
      matched_employees: movers.slice(0, 5).map((m) => ({
        id: m.emp.id,
        name: m.emp.name,
        department: m.emp.department,
        detail: `+${m.delta.toFixed(2)} (${m.first.overall_score} → ${m.latest.overall_score})`,
      })),
      follow_up_suggestions: [
        "Who hasn't been reviewed this month?",
        "Who needs coaching or has scores below 3.0?",
      ],
    };
  }

  if (lower.includes("department")) {
    const byDept = new Map<string, Review[]>();
    for (const r of monthReviews) {
      const emp = employees.find((e) => e.id === r.employee_id);
      if (!emp) continue;
      const list = byDept.get(emp.department) ?? [];
      list.push(r);
      byDept.set(emp.department, list);
    }

    const summaryParts = Array.from(byDept.entries())
      .map(([dept, list]) => {
        const avgOverall = (
          list.reduce((s, r) => s + r.overall_score, 0) / list.length
        ).toFixed(2);
        return { dept, count: list.length, avgOverall: Number(avgOverall) };
      })
      .sort((a, b) => b.avgOverall - a.avgOverall);

    return {
      source: "heuristic",
      answer:
        summaryParts.length === 0
          ? `No reviews recorded yet for ${formatMonthLabel(activeMonth)}.`
          : `Department averages for ${formatMonthLabel(activeMonth)}: ${summaryParts
              .map(
                (d) =>
                  `${d.dept}: ${d.avgOverall.toFixed(2)}/5 (${d.count} reviewed)`
              )
              .join("; ")}.`,
      matched_employees: [],
      follow_up_suggestions: [
        "Who hasn't been reviewed this month?",
        "Who needs coaching or has scores below 3.0?",
      ],
    };
  }

  // Default overview answer
  const avg =
    monthReviews.length > 0
      ? (
          monthReviews.reduce((s, r) => s + r.overall_score, 0) /
          monthReviews.length
        ).toFixed(2)
      : "N/A";
  const pendingCount = employees.length - reviewedIds.size;

  return {
    source: "heuristic",
    answer: `For ${formatMonthLabel(activeMonth)}, ${monthReviews.length} of ${
      employees.length
    } employees have been reviewed with an average score of ${avg}/5 (${pendingCount} pending). Add a GEMINI_API_KEY in .env.local for open-ended natural-language reasoning across all comments and trends.`,
    matched_employees: employees
      .filter((e) => !reviewedIds.has(e.id))
      .slice(0, 5)
      .map((e) => ({
        id: e.id,
        name: e.name,
        department: e.department,
        detail: `Pending ${formatMonthLabel(activeMonth)} review`,
      })),
    follow_up_suggestions: [
      "Who hasn't been reviewed this month?",
      "Who needs coaching or has scores below 3.0?",
      "Who improved the most over the last 3 months?",
    ],
  };
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const question =
      typeof body.question === "string" ? body.question.trim() : "";
    const activeMonth =
      typeof body.activeMonth === "string" &&
      /^\d{4}-\d{2}$/.test(body.activeMonth)
        ? body.activeMonth
        : getCurrentMonthKey();

    if (!question) {
      return NextResponse.json(
        { error: "Please enter a question." },
        { status: 400 }
      );
    }

    const { members, reviews } = await getBootstrapData();
    const employees = members.filter((m) => m.role === "employee");

    const structuredTeamSnapshot = employees.map((emp) => {
      const empReviews = reviews
        .filter((r) => r.employee_id === emp.id)
        .sort((a, b) => a.review_month.localeCompare(b.review_month));
      const activeMonthReview = empReviews.find(
        (r) => r.review_month === activeMonth
      );

      return {
        id: emp.id,
        name: emp.name,
        title: emp.title,
        department: emp.department,
        reviewed_in_active_month: Boolean(activeMonthReview),
        history: empReviews.map((r) => ({
          month: r.review_month,
          output_quality: r.output_quality,
          attendance: r.attendance,
          teamwork: r.teamwork,
          overall_score: r.overall_score,
          comment: r.comment,
        })),
      };
    });

    const reviewedNames = structuredTeamSnapshot
      .filter((e) => e.reviewed_in_active_month)
      .map((e) => e.name);
    const unreviewedNames = structuredTeamSnapshot
      .filter((e) => !e.reviewed_in_active_month)
      .map((e) => e.name);

    const deptMap = new Map<
      string,
      { overall: number[]; output: number[]; attendance: number[]; teamwork: number[] }
    >();
    for (const emp of employees) {
      const rev = reviews.find(
        (r) => r.employee_id === emp.id && r.review_month === activeMonth
      );
      if (!rev) continue;
      const entry = deptMap.get(emp.department) ?? {
        overall: [],
        output: [],
        attendance: [],
        teamwork: [],
      };
      entry.overall.push(rev.overall_score);
      entry.output.push(rev.output_quality);
      entry.attendance.push(rev.attendance);
      entry.teamwork.push(rev.teamwork);
      deptMap.set(emp.department, entry);
    }

    const avgArr = (arr: number[]) =>
      Number((arr.reduce((s, n) => s + n, 0) / arr.length).toFixed(2));

    const departmentAverages = Array.from(deptMap.entries()).map(
      ([department, vals]) => ({
        department,
        reviewed_count: vals.overall.length,
        avg_overall: avgArr(vals.overall),
        avg_output_quality: avgArr(vals.output),
        avg_attendance: avgArr(vals.attendance),
        avg_teamwork: avgArr(vals.teamwork),
      })
    );

    const systemInstruction = `You are an HR & People Analytics Assistant for Crystal Group's 20-person team.
Answer the manager's question accurately using ONLY the provided precomputed summary and employee review records. Do not invent names, scores, or dates, and always use the exact precomputed counts.
Notice active_month is "${activeMonth}" (${formatMonthLabel(activeMonth)}).
Return valid JSON matching this exact shape:
{
  "answer": "clear, concise plain-English answer (2-5 sentences) citing exact employee names, numbers, or counts",
  "matched_employees": [
    {
      "id": "emp-XX",
      "name": "Employee Name",
      "department": "Department",
      "detail": "short factual reason or score summary"
    }
  ],
  "follow_up_suggestions": string[] (2-3 relevant follow-up questions)
}`;

    const prompt = JSON.stringify(
      {
        active_month: activeMonth,
        question,
        team_count: employees.length,
        active_month_summary: {
          reviewed_count: reviewedNames.length,
          unreviewed_count: unreviewedNames.length,
          unreviewed_names: unreviewedNames,
          department_averages: departmentAverages,
        },
        employees: structuredTeamSnapshot,
      },
      null,
      2
    );

    let geminiResult: Omit<HrQueryResult, "source"> | null = null;
    try {
      geminiResult = await generateGeminiJson<Omit<HrQueryResult, "source">>(
        prompt,
        systemInstruction
      );
    } catch (aiErr) {
      const info = parseGeminiError(aiErr);
      if (info.isTransientOutage) {
        return NextResponse.json({
          ...buildHeuristicHrAnswer(question, activeMonth, employees, reviews),
          notice:
            "Gemini API is temporarily busy (503). Answered directly from live Supabase records.",
        } satisfies HrQueryResult);
      }
      return NextResponse.json({ error: info.message }, { status: 502 });
    }

    if (!geminiResult) {
      return NextResponse.json(
        buildHeuristicHrAnswer(question, activeMonth, employees, reviews)
      );
    }

    return NextResponse.json({
      source: "gemini",
      ...geminiResult,
    } satisfies HrQueryResult);
  } catch (error) {
    const { message } = parseGeminiError(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
