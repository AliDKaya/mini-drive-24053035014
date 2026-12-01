import { NextRequest, NextResponse } from "next/server";
import { actor, command, failure, reconcile } from "@/lib/server";
import { z } from "zod";
import { nameSchema } from "@/lib/rules";
export const runtime = "nodejs";
const schema = z.object({
  op: z.enum([
    "folder_save",
    "file_save",
    "trash",
    "restore",
    "share_save",
    "share_delete",
    "profile_save",
    "purge",
    "empty_trash",
    "account_delete",
  ]),
  data: z.record(z.string(), z.unknown()).default({}),
});
export async function GET(req: NextRequest) {
  try {
    const { db, user } = await actor(req);
    await reconcile(db, user.id);
    return NextResponse.json(await command(db, user.id, "snapshot"), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (e) {
    return failure(e);
  }
}
export async function POST(req: NextRequest) {
  try {
    const { db, user } = await actor(req);
    const { op, data } = schema.parse(await req.json());
    if (["folder_save", "file_save", "profile_save"].includes(op))
      data.name = nameSchema.parse(data.name);
    if (op === "share_save") {
      data.email = z.email().parse(data.email);
      data.permission = z.enum(["viewer", "editor"]).parse(data.permission);
    }
    if (op === "purge" || op === "empty_trash" || op === "account_delete") {
      if (op === "account_delete")
        await command(db, user.id, "account_prepare");
      else
        await command(db, user.id, "purge_prepare", {
          ...data,
          all: op === "empty_trash",
        });
      await reconcile(db, user.id);
      await command(db, user.id, "purge_finish");
      if (op === "account_delete") {
        const deleted = await db.auth.admin.deleteUser(user.id);
        if (deleted.error) throw deleted.error;
      }
    } else await command(db, user.id, op, data);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return failure(e);
  }
}
