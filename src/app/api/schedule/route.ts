import { NextResponse } from "next/server";
import { fetchAndParseSchedule } from "@/lib/parser";

export const revalidate = 3600; // revalidate every hour

export async function GET() {
  try {
    const entries = await fetchAndParseSchedule();
    return NextResponse.json(entries);
  } catch (error) {
    console.error("Failed to parse schedule:", error);
    return NextResponse.json(
      { error: "Failed to fetch or parse schedule data" },
      { status: 500 },
    );
  }
}
