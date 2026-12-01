import { NextRequest } from "next/server";
import { actor, command, failure } from "@/lib/server";
export const runtime = "nodejs";
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { db, user } = await actor(req),
      { id } = await params;
    const file = await command(db, user.id, "file_access", { id });
    const { data, error } = await db.storage
      .from("drive")
      .download(file.storage_path);
    if (error) throw error;
    const filename = encodeURIComponent(file.name);
    return new Response(data, {
      headers: {
        "Content-Type": file.mime_type,
        "Content-Disposition": `${req.nextUrl.searchParams.has("download") ? "attachment" : "inline"}; filename*=UTF-8''${filename}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy":
          "sandbox; default-src 'none'; style-src 'unsafe-inline'",
      },
    });
  } catch (e) {
    return failure(e);
  }
}
