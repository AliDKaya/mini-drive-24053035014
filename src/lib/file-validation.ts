import { fileTypeFromBuffer } from "file-type";
import { MAX_FILE_SIZE, nameSchema } from "./rules.ts";
export const MIME_EXTENSIONS: Record<string, string[]> = {
  "image/jpeg": ["jpg", "jpeg"],
  "image/png": ["png"],
  "image/webp": ["webp"],
  "application/pdf": ["pdf"],
};
export async function inspectUpload(bytes: Uint8Array, originalName: string) {
  const name = nameSchema.parse(originalName);
  if (!bytes.length || bytes.length > MAX_FILE_SIZE)
    throw new Error("Dosya boş olamaz ve en fazla 3 MB olabilir.");
  let type;
  try {
    type = await fileTypeFromBuffer(bytes);
  } catch {
    throw new Error("Dosya içeriği okunamadı.");
  }
  if (!type || !MIME_EXTENSIONS[type.mime])
    throw new Error(
      "Yalnızca gerçek JPG, PNG, WEBP ve PDF dosyaları kabul edilir.",
    );
  const extension = name.split(".").pop()?.toLowerCase() || "";
  if (!MIME_EXTENSIONS[type.mime].includes(extension))
    throw new Error("Dosyanın uzantısı gerçek içeriğiyle eşleşmiyor.");
  return { name, mime: type.mime, size: bytes.length };
}
