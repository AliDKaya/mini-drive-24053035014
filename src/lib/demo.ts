import type { SupabaseClient } from "@supabase/supabase-js";
export const DEMO_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=",
  "base64",
);
export async function ensureDemo(db: SupabaseClient) {
  const listed = await db.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (listed.error) throw listed.error;
  const users = [];
  for (const letter of ["a", "b"]) {
    const email = `${letter}@demo.com`;
    let user = listed.data.users.find((u) => u.email === email);
    if (!user) {
      const r = await db.auth.admin.createUser({
        email,
        password: "Demo1234",
        email_confirm: true,
        user_metadata: { display_name: `Demo ${letter.toUpperCase()}` },
      });
      if (r.error) throw r.error;
      user = r.data.user;
    }
    users.push(user);
  }
  async function folder(
    owner: string,
    name: string,
    parent_id: string | null = null,
  ) {
    let q = db
      .from("folders")
      .select("id")
      .eq("user_id", owner)
      .eq("name", name)
      .is("deleted_at", null);
    q = parent_id ? q.eq("parent_id", parent_id) : q.is("parent_id", null);
    const found = await q.maybeSingle();
    if (found.error) throw found.error;
    if (found.data) return found.data.id as string;
    const r = await db
      .from("folders")
      .insert({ user_id: owner, name, parent_id })
      .select("id")
      .single();
    if (r.error) throw r.error;
    return r.data.id as string;
  }
  const root = await folder(users[0].id, "Dersler"),
    sub = await folder(users[0].id, "Web Programlama", root),
    deep = await folder(users[0].id, "Hafta 6", sub),
    shared = await folder(users[0].id, "Ortak klasör"),
    privateB = await folder(users[1].id, "B özel alanı");
  const share = await db
    .from("shares")
    .upsert(
      {
        owner_id: users[0].id,
        recipient_id: users[1].id,
        recipient_email: "b@demo.com",
        kind: "folder",
        target_id: shared,
        permission: "editor",
      },
      { onConflict: "recipient_id,kind,target_id" },
    );
  if (share.error) throw share.error;
  for (const [owner, target, name] of [
    [users[0].id, root, "Örnek görsel.png"],
    [users[0].id, deep, "Ödev görseli.png"],
    [users[0].id, shared, "Birlikte çalışma.png"],
    [users[1].id, privateB, "B özel görsel.png"],
  ]) {
    const existing = await db
      .from("files")
      .select("id")
      .eq("folder_id", target)
      .eq("name", name)
      .is("deleted_at", null)
      .maybeSingle();
    if (existing.data) continue;
    const id = crypto.randomUUID();
    const r = await db.rpc("drive_command", {
      p_actor: owner,
      p_op: "upload_reserve",
      p_data: {
        id,
        name,
        mime: "image/png",
        size: DEMO_PNG.length,
        folder_id: target,
      },
    });
    if (r.error) {
      if (r.error.message.includes("kota")) continue;
      throw r.error;
    }
    const up = await db.storage
      .from("drive")
      .upload(r.data.storage_path, DEMO_PNG, { contentType: "image/png" });
    if (up.error) {
      await db.from("files").delete().eq("id", id);
      throw up.error;
    }
    const finish = await db
      .from("files")
      .update({ status: "ready" })
      .eq("id", id);
    if (finish.error) throw finish.error;
  }
  return users.map((u) => u.id);
}
