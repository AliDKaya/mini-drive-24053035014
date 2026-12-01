import { NextResponse } from "next/server";
import { admin, failure } from "@/lib/server";
import { ensureDemo } from "@/lib/demo";
export const runtime = "nodejs";
let initialized = 0;
let active: Promise<unknown> | null = null;
export async function POST() {
  try {
    if (Date.now() - initialized > 30000) {
      active ??= ensureDemo(admin());
      try {
        await active;
        initialized = Date.now();
      } finally {
        active = null;
      }
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    return failure(e);
  }
}
