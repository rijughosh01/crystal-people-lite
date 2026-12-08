import { NextRequest, NextResponse } from "next/server";
import { computeOverallScore } from "@/lib/formatters";
import { generateGeminiJson, parseGeminiError } from "@/lib/gemini";
import { FeedbackAnalysisResult } from "@/lib/types";

interface AnalyzeRequest {
  employeeName: string;
  employeeTitle: string;
  outputQuality: number;
  attendance: number;
  teamwork: number;
  draftComment: string;
  recentComments?: string[];
}

function buildHeuristicAnalysis(
  body: AnalyzeRequest
): FeedbackAnalysisResult {
  const avg = computeOverallScore(
    body.outputQuality,
    body.attendance,
    body.teamwork
  );
  const text = body.draftComment.trim();
  const lower = text.toLowerCase();

  const positiveWords = [
    "great",
    "excellent",
    "amazing",
    "awesome",
    "good",
    "outstanding",
    "stellar",
    "perfect",
  ];
  const negativeWords = [
    "missed",
    "late",
    "bug",
    "bugs",
    "delay",
    "delayed",
    "poor",
    "struggling",
    "inconsistent",
    "slow",
    "failed",
    "issue",
  ];

  const hasPositive = positiveWords.some((w) => lower.includes(w));
  const hasNegative = negativeWords.some((w) => lower.includes(w));
  const minScore = Math.min(body.outputQuality, body.attendance, body.teamwork);
  const maxScore = Math.max(body.outputQuality, body.attendance, body.teamwork);

  let consistency_status: FeedbackAnalysisResult["consistency_status"] =
    "aligned";
  let consistency_reason =
    "The tone of your written feedback aligns well with the numeric ratings.";

  if (avg <= 3.0 && hasPositive && !hasNegative) {
    consistency_status = "mismatch";
    consistency_reason = `Average score is ${avg}/5 (with a low of ${minScore}/5), yet the comment reads purely positive without naming the gap.`;
  } else if (avg >= 4.3 && hasNegative && !hasPositive) {
    consistency_status = "mismatch";
    consistency_reason = `Average score is ${avg}/5, yet the comment focuses on misses or delays without explaining why scores stayed high.`;
  } else if (maxScore - minScore >= 2 && text.length < 70) {
    consistency_status = "warning";
    consistency_reason =
      "There is a 2+ point spread across dimensions; consider briefly addressing both the high and low dimension.";
  }

  const wordCount = text.split(/\s+/).filter(Boolean).length;
  const specificity_score = Math.min(
    10,
    Math.max(2, Math.round(wordCount / 3) + (hasNegative || wordCount > 14 ? 2 : 0))
  );

  const weakDims: string[] = [];
  if (body.outputQuality <= 3) weakDims.push("Output Quality");
  if (body.attendance <= 3) weakDims.push("Attendance");
  if (body.teamwork <= 3) weakDims.push("Teamwork");

  const improvement_actions: string[] = [];
  if (body.outputQuality <= 3) {
    improvement_actions.push(
      "Schedule a mid-sprint deliverable check and agree on a definition-of-done checklist before handoff."
    );
  }
  if (body.attendance <= 3) {
    improvement_actions.push(
      "Set clear standup/shift check-in expectations and require 15-minute advance notice for schedule changes."
    );
  }
  if (body.teamwork <= 3) {
    improvement_actions.push(
      "Pair on cross-team handoffs twice a week and post brief end-of-day blocker updates in the team channel."
    );
  }

  const suggested_rewrite =
    weakDims.length > 0
      ? `${body.employeeName} showed ${avg >= 3.5 ? "solid progress" : "mixed results"} this month (Output ${body.outputQuality}/5, Attendance ${body.attendance}/5, Teamwork ${body.teamwork}/5). ${text} Priority focus for next month: ${improvement_actions[0]}`
      : `${body.employeeName} delivered strong, reliable work across Output Quality (${body.outputQuality}/5), Attendance (${body.attendance}/5), and Teamwork (${body.teamwork}/5). ${text} Keep building on this momentum by documenting wins for the wider team.`;

  return {
    source: "heuristic",
    consistency_status,
    consistency_reason,
    specificity_score,
    strengths_detected:
      wordCount >= 12
        ? ["Includes concrete context beyond a one-liner"]
        : [],
    missing_context: [
      ...(wordCount < 10
        ? ["Add at least one specific deliverable, metric, or observed behavior."]
        : []),
      ...(weakDims.length > 0
        ? [`Explain expectations for: ${weakDims.join(", ")}.`]
        : []),
    ],
    suggested_rewrite,
    improvement_actions,
  };
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as AnalyzeRequest;

    if (!body.draftComment || body.draftComment.trim().length < 3) {
      return NextResponse.json(
        { error: "Enter a draft comment first so AI can review it." },
        { status: 400 }
      );
    }

    const systemInstruction = `You are an experienced People Ops & Engineering Manager coach at Crystal Group.
Evaluate a manager's draft monthly performance check-in against the 1-5 scores they selected.
Be direct, fair, and practical. Avoid corporate fluff.
Return valid JSON matching this exact shape:
{
  "consistency_status": "aligned" | "warning" | "mismatch",
  "consistency_reason": "short 1-2 sentence explanation",
  "specificity_score": number (1 to 10),
  "strengths_detected": string[] (max 3),
  "missing_context": string[] (max 3),
  "suggested_rewrite": "concise, behavior-specific rewrite calibrated to the exact scores (2-3 sentences)",
  "improvement_actions": string[] (2-3 concrete 30-day actions if any score <= 3, else 0-1 stretch goal)
}`;

    const prompt = JSON.stringify(
      {
        employee: {
          name: body.employeeName,
          title: body.employeeTitle,
        },
        scores: {
          output_quality: body.outputQuality,
          attendance: body.attendance,
          teamwork: body.teamwork,
          overall: computeOverallScore(
            body.outputQuality,
            body.attendance,
            body.teamwork
          ),
        },
        draft_comment: body.draftComment,
        recent_prior_comments: body.recentComments ?? [],
      },
      null,
      2
    );

    let geminiResult: Omit<FeedbackAnalysisResult, "source"> | null = null;
    try {
      geminiResult = await generateGeminiJson<
        Omit<FeedbackAnalysisResult, "source">
      >(prompt, systemInstruction);
    } catch (aiErr) {
      const info = parseGeminiError(aiErr);
      if (info.isTransientOutage) {
        return NextResponse.json({
          ...buildHeuristicAnalysis(body),
          notice:
            "Gemini API is temporarily busy (503). Showing local consistency analysis.",
        } satisfies FeedbackAnalysisResult);
      }
      return NextResponse.json({ error: info.message }, { status: 502 });
    }

    if (!geminiResult) {
      return NextResponse.json(buildHeuristicAnalysis(body));
    }

    return NextResponse.json({
      source: "gemini",
      ...geminiResult,
    } satisfies FeedbackAnalysisResult);
  } catch (error) {
    const { message } = parseGeminiError(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
