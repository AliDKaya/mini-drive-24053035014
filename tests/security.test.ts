import { test } from "node:test";
import assert from "node:assert/strict";
import { inspectUpload } from "../src/lib/file-validation.ts";
import { permissionFor, type Grant, type Entry } from "../src/lib/access.ts";
import { MAX_FILE_SIZE, USER_QUOTA } from "../src/lib/rules.ts";
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=",
  "base64",
);
test("gerçek PNG içeriği kabul edilir", async () =>
  assert.equal((await inspectUpload(png, "foto.png")).mime, "image/png"));
test("adı JPG yapılmış EXE reddedilir", async () =>
  assert.rejects(() =>
    inspectUpload(Buffer.from("MZ fake executable"), "foto.jpg"),
  ));
test("doğru içerik yanlış uzantıyla reddedilir", async () =>
  assert.rejects(() => inspectUpload(png, "foto.pdf")));
test("3 MB sınırı ve 20 MB kota sabitleri", () => {
  assert.equal(MAX_FILE_SIZE, 3145728);
  assert.equal(USER_QUOTA, 20971520);
});
test("sunucuda 3 MB üzeri reddedilir", async () =>
  assert.rejects(() =>
    inspectUpload(Buffer.alloc(MAX_FILE_SIZE + 1), "foto.png"),
  ));
const folder: Entry = {
  id: "root",
  user_id: "A",
  parent_id: null,
  deleted_at: null,
  trash_root: null,
};
const child: Entry = {
  id: "child",
  user_id: "A",
  parent_id: "root",
  deleted_at: null,
  trash_root: null,
};
const file: Entry = {
  id: "file",
  user_id: "A",
  folder_id: "child",
  deleted_at: null,
  trash_root: null,
  status: "ready",
};
const grant: Grant = {
  id: "share",
  owner_id: "A",
  recipient_id: "B",
  kind: "folder",
  target_id: "root",
  permission: "viewer",
  recipient_email: "b@demo.com",
};
test("özel dosya başka kullanıcıya kapalıdır", () =>
  assert.equal(permissionFor("B", "file", file, [folder, child], []), null));
test("görüntüleyici izni iç içe dosyaya geçer", () =>
  assert.equal(
    permissionFor("B", "file", file, [folder, child], [grant]),
    "viewer",
  ));
test("düzenleyici izni iç içe klasöre geçer", () =>
  assert.equal(
    permissionFor(
      "B",
      "folder",
      child,
      [folder, child],
      [{ ...grant, permission: "editor" }],
    ),
    "editor",
  ));
test("paylaşım kaldırılınca erişim kaybolur", () =>
  assert.equal(permissionFor("B", "file", file, [folder, child], []), null));
test("çöpteki paylaşılan dosya kapalıdır", () =>
  assert.equal(
    permissionFor(
      "B",
      "file",
      { ...file, deleted_at: new Date().toISOString() },
      [folder, child],
      [grant],
    ),
    null,
  ));
