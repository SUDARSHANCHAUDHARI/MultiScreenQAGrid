import { NextResponse } from "next/server";
import { buildHeatmap } from "@/lib/heatmap";

export async function GET() {
  return NextResponse.json(buildHeatmap());
}
