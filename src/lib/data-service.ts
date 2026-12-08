import { SEED_REVIEWS, SEED_TEAM_MEMBERS } from "./demo-data";
import { computeOverallScore } from "./formatters";
import { getSupabaseClient } from "./supabase";
import { Review, ReviewInput, TeamMember } from "./types";

declare global {
  var __crystalPeopleDemoReviews: Review[] | undefined;
}

function getDemoReviewsStore(): Review[] {
  if (!globalThis.__crystalPeopleDemoReviews) {
    globalThis.__crystalPeopleDemoReviews = [...SEED_REVIEWS];
  }
  return globalThis.__crystalPeopleDemoReviews;
}

export interface BootstrapPayload {
  storageMode: "supabase" | "demo";
  aiConfigured: boolean;
  members: TeamMember[];
  reviews: Review[];
  supabaseError?: string;
}

export async function getBootstrapData(): Promise<BootstrapPayload> {
  const aiConfigured = Boolean(
    process.env.GEMINI_API_KEY?.trim() &&
      !process.env.GEMINI_API_KEY.includes("your-gemini-api-key")
  );

  const supabase = getSupabaseClient();

  if (supabase) {
    const [membersRes, reviewsRes] = await Promise.all([
      supabase
        .from("team_members")
        .select("*")
        .order("id", { ascending: true }),
      supabase
        .from("reviews")
        .select("*")
        .order("review_month", { ascending: false })
        .order("created_at", { ascending: false }),
    ]);

    if (!membersRes.error && !reviewsRes.error && membersRes.data) {
      const normalizedReviews: Review[] = (reviewsRes.data ?? []).map((row) => ({
        ...row,
        overall_score: Number(
          row.overall_score ??
            computeOverallScore(row.output_quality, row.attendance, row.teamwork)
        ),
      }));

      return {
        storageMode: "supabase",
        aiConfigured,
        members: membersRes.data as TeamMember[],
        reviews: normalizedReviews,
      };
    }

    const message =
      membersRes.error?.message ||
      reviewsRes.error?.message ||
      "Could not query Supabase tables. Did you run supabase/setup.sql?";

    return {
      storageMode: "demo",
      aiConfigured,
      members: [...SEED_TEAM_MEMBERS],
      reviews: [...getDemoReviewsStore()].sort((a, b) =>
        b.review_month.localeCompare(a.review_month)
      ),
      supabaseError: message,
    };
  }

  return {
    storageMode: "demo",
    aiConfigured,
    members: [...SEED_TEAM_MEMBERS],
    reviews: [...getDemoReviewsStore()].sort((a, b) =>
      b.review_month.localeCompare(a.review_month)
    ),
  };
}

export async function upsertReview(input: ReviewInput): Promise<{
  review: Review;
  storageMode: "supabase" | "demo";
}> {
  const supabase = getSupabaseClient();

  if (supabase) {
    const { data, error } = await supabase
      .from("reviews")
      .upsert(
        {
          employee_id: input.employee_id,
          manager_id: input.manager_id,
          review_month: input.review_month,
          output_quality: input.output_quality,
          attendance: input.attendance,
          teamwork: input.teamwork,
          comment: input.comment.trim(),
          ai_consistency_note: input.ai_consistency_note ?? null,
        },
        { onConflict: "employee_id,review_month" }
      )
      .select("*")
      .single();

    if (error) {
      throw new Error(`Supabase error saving review: ${error.message}`);
    }

    return {
      storageMode: "supabase",
      review: {
        ...data,
        overall_score: Number(
          data.overall_score ??
            computeOverallScore(
              data.output_quality,
              data.attendance,
              data.teamwork
            )
        ),
      } as Review,
    };
  }

  const store = getDemoReviewsStore();
  const nowIso = new Date().toISOString();
  const existingIndex = store.findIndex(
    (item) =>
      item.employee_id === input.employee_id &&
      item.review_month === input.review_month
  );

  const saved: Review = {
    id:
      existingIndex >= 0
        ? store[existingIndex].id
        : `rev-${input.review_month}-${input.employee_id}-${Date.now()}`,
    employee_id: input.employee_id,
    manager_id: input.manager_id,
    review_month: input.review_month,
    output_quality: input.output_quality,
    attendance: input.attendance,
    teamwork: input.teamwork,
    overall_score: computeOverallScore(
      input.output_quality,
      input.attendance,
      input.teamwork
    ),
    comment: input.comment.trim(),
    ai_consistency_note: input.ai_consistency_note ?? null,
    created_at:
      existingIndex >= 0 ? store[existingIndex].created_at : nowIso,
    updated_at: nowIso,
  };

  if (existingIndex >= 0) {
    store[existingIndex] = saved;
  } else {
    store.unshift(saved);
  }

  return {
    storageMode: "demo",
    review: saved,
  };
}
