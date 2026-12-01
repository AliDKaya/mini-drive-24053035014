import "server-only";
import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
export function admin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
    key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key)
    throw new Error("Sunucu bağlantısı henüz yapılandırılmadı.");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
export async function actor(req: NextRequest) {
  const token = req.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  if (!token) throw new Error("Oturum açmanız gerekiyor.");
  const db = admin();
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user)
    throw new Error("Oturum geçersiz. Yeniden giriş yapın.");
  return { db, user: data.user };
}
export async function command(
  db: ReturnType<typeof admin>,
  userId: string,
  op: string,
  payload: Record<string, unknown> = {},
) {
  const { data, error } = await db.rpc("drive_command", {
    p_actor: userId,
    p_op: op,
    p_data: payload,
  });
  if (error) throw new Error(error.message);
  return data;
}
export function failure(error: unknown) {
  const e = error as { message?: string };
  const message = e.message || "İşlem tamamlanamadı.";
  const status = /Oturum/.test(message)
    ? 401
    : /Yetki|erişim|izin|izni|yalnızca|sahibi/.test(message)
      ? 403
      : 400;
  return NextResponse.json(
    { error: message },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}
// Durable deleting/pending states make retries idempotent across Storage and Postgres.
export async function reconcile(db: ReturnType<typeof admin>, userId: string) {
  const { data, error } = await db
    .from("files")
    .select("id,storage_path,status,created_at")
    .eq("user_id", userId)
    .in("status", ["deleting", "pending"]);
  if (error) throw error;
  for (const file of data || []) {
    if (
      file.status === "pending" &&
      Date.now() - new Date(file.created_at).getTime() < 10 * 60 * 1000
    )
      continue;
    const removed = await db.storage.from("drive").remove([file.storage_path]);
    if (removed.error)
      throw new Error(
        "Depolama temizliği tamamlanamadı. İşlem güvenle yeniden denenecek.",
      );
    const deleted = await db
      .from("files")
      .delete()
      .eq("id", file.id)
      .in("status", ["deleting", "pending"]);
    if (deleted.error) throw deleted.error;
  }
}
