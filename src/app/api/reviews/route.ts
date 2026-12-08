import { NextRequest, NextResponse } from "next/server";
import { upsertReview } from "@/lib/data-service";

function isValidScore(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= 5
  );
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const employee_id =
      typeof body.employee_id === "string" ? body.employee_id.trim() : "";
    const manager_id =
      typeof body.manager_id === "string" ? body.manager_id.trim() : "";
    const review_month =
      typeof body.review_month === "string" ? body.review_month.trim() : "";
    const comment =
      typeof body.comment === "string" ? body.comment.trim() : "";
    const ai_consistency_note =
      typeof body.ai_consistency_note === "string"
        ? body.ai_consistency_note.trim() || null
        : null;

    if (!employee_id || !manager_id) {
      return NextResponse.json(
        { error: "Both employee_id and manager_id are required." },
        { status: 400 }
      );
    }

    if (!/^\d{4}-\d{2}$/.test(review_month)) {
      return NextResponse.json(
        { error: "review_month must use YYYY-MM format." },
        { status: 400 }
      );
    }

    if (
      !isValidScore(body.output_quality) ||
      !isValidScore(body.attendance) ||
      !isValidScore(body.teamwork)
    ) {
      return NextResponse.json(
        {
          error:
            "output_quality, attendance, and teamwork must be integers from 1 to 5.",
        },
        { status: 400 }
      );
    }

    if (comment.length < 5) {
      return NextResponse.json(
        { error: "Please include a meaningful written comment (at least 5 characters)." },
        { status: 400 }
      );
    }

    const result = await upsertReview({
      employee_id,
      manager_id,
      review_month,
      output_quality: body.output_quality,
      attendance: body.attendance,
      teamwork: body.teamwork,
      comment,
      ai_consistency_note,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to save review";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
