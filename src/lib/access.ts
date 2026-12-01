export type Entry = {
  id: string;
  user_id: string;
  parent_id?: string | null;
  folder_id?: string | null;
  deleted_at: string | null;
  trash_root: string | null;
  status?: string;
};
export type Grant = {
  id: string;
  owner_id: string;
  recipient_id: string;
  kind: "file" | "folder";
  target_id: string;
  permission: "viewer" | "editor";
  recipient_email: string;
};
export function permissionFor(
  actor: string,
  kind: "file" | "folder",
  entry: Entry,
  folders: Entry[],
  shares: Grant[],
): "owner" | "editor" | "viewer" | null {
  if (entry.user_id === actor) return "owner";
  if (entry.deleted_at || (entry.status && entry.status !== "ready"))
    return null;
  const ids = new Set<string>();
  let cursor: Entry | undefined =
    kind === "folder" ? entry : folders.find((f) => f.id === entry.folder_id);
  while (cursor && !ids.has(cursor.id)) {
    if (cursor.deleted_at) return null;
    ids.add(cursor.id);
    cursor = folders.find((f) => f.id === cursor?.parent_id);
  }
  const grants = shares.filter(
    (s) =>
      s.recipient_id === actor &&
      s.owner_id === entry.user_id &&
      ((s.kind === kind && s.target_id === entry.id) ||
        (s.kind === "folder" && ids.has(s.target_id))),
  );
  return grants.some((s) => s.permission === "editor")
    ? "editor"
    : grants.length
      ? "viewer"
      : null;
}
