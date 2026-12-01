import { z } from 'zod';
export const MAX_FILE_SIZE = 10 * 1024 * 1024;
export const PAGE_SIZE = 10;
export const nameSchema = z.string().trim().min(1, 'Ad boş bırakılamaz.').max(120, 'Ad en fazla 120 karakter olabilir.').refine(n => !/[\\/\x00-\x1f]/.test(n), 'Ad, eğik çizgi veya kontrol karakteri içeremez.');
export const folderSchema = z.object({ name: nameSchema, parent_id: z.uuid().nullable() });
export const fileSchema = z.object({ name: nameSchema, description: z.string().trim().max(500, 'Açıklama en fazla 500 karakter olabilir.'), folder_id: z.uuid().nullable() });
export function validateUpload(file: { size: number; name: string }) {
  const name = nameSchema.safeParse(file.name);
  if (!name.success) return name.error.issues[0].message;
  if (file.size <= 0) return 'Boş dosya yüklenemez.';
  if (file.size > MAX_FILE_SIZE) return 'Tek dosya en fazla 10 MB olabilir.';
  return null;
}
export function canDeleteFolder(fileCount: number, childCount: number) { return fileCount === 0 && childCount === 0; }
export function formatBytes(size: number) { return size < 1024 ? `${size} B` : size < 1024 * 1024 ? `${(size / 1024).toFixed(1)} KB` : `${(size / 1024 / 1024).toFixed(1)} MB`; }
export function classifyFile(mime: string) { return mime.startsWith('image/') ? 'image' : mime.startsWith('video/') ? 'video' : mime.startsWith('audio/') ? 'audio' : mime.includes('pdf') ? 'pdf' : 'document'; }
