import { createClient } from '@supabase/supabase-js';
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const supabase = url && key ? createClient(url, key) : null;
export type Folder = { id: string; name: string; parent_id: string | null; created_at: string };
export type DriveFile = { id: string; name: string; description: string; folder_id: string | null; storage_path: string; size: number; mime_type: string; created_at: string };
