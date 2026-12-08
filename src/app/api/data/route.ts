import { connection, NextResponse } from "next/server";
import { getBootstrapData } from "@/lib/data-service";

export async function GET() {
  await connection();
  try {
    const payload = await getBootstrapData();
    return NextResponse.json(payload);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load team data";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
