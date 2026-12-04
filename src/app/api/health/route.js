import { NextResponse } from "next/server";
import { db } from "@/lib/supabase";

export const dynamic = "force-dynamic";

// Visit /api/health after deploying: {"ok":true} means the app can reach the database with your keys.
// It reveals nothing else. Later, the scheduled GitHub Action can call it to keep the free database awake.
export async function GET() {
  try {
    const { error } = await db().from("class_spaces").select("id", { count: "exact", head: true });
    if (error) throw error;
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("health check failed:", err);
    return NextResponse.json({ ok: false }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
