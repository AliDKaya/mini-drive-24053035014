import { NextRequest, NextResponse } from "next/server";
import { actor, command, failure } from "@/lib/server";
import { inspectUpload } from "@/lib/file-validation";
import { MAX_FILE_SIZE } from "@/lib/rules";
export const runtime = "nodejs";
export async function POST(req: NextRequest) {
  try {
    const { db, user } = await actor(req);
    if (Number(req.headers.get("content-length")) > MAX_FILE_SIZE + 65536)
      throw new Error("Dosya en fazla 3 MB olabilir.");
    const form = await req.formData(),
      file = form.get("file");
    if (!(file instanceof File)) throw new Error("Bir dosya seçin.");
    if (file.size > MAX_FILE_SIZE)
      throw new Error("Dosya en fazla 3 MB olabilir.");
    const bytes = new Uint8Array(await file.arrayBuffer()),
      verified = await inspectUpload(bytes, file.name);
    const id = crypto.randomUUID(),
      path = `${user.id}/${id}`;
    // Owner and quota are resolved transactionally by the server-only database command.
    const pending = await command(db, user.id, "upload_reserve", {
      ...verified,
      id,
      path,
      folder_id: form.get("folder_id") || null,
    });
    const upload = await db.storage
      .from("drive")
      .upload(pending.storage_path, bytes, {
        contentType: verified.mime,
        upsert: false,
      });
    if (upload.error) {
      await db.from("files").delete().eq("id", id).eq("status", "pending");
      throw upload.error;
    }
    try {
      const finish = await db
        .from("files")
        .update({ status: "ready" })
        .eq("id", id)
        .eq("status", "pending")
        .select("id")
        .single();
      if (finish.error) throw finish.error;
    } catch (e) {
      const cleanup = await db.storage
        .from("drive")
        .remove([pending.storage_path]);
      if (!cleanup.error)
        await db.from("files").delete().eq("id", id).eq("status", "pending");
      throw e;
    }
    return NextResponse.json({ ok: true, id });
  } catch (e) {
    return failure(e);
  }
}
