"use client";
import { useState, useEffect, useCallback, useRef } from "react";
import type { Session } from "@supabase/supabase-js";
import {
  Cloud,
  Folder as FolderIcon,
  FileText,
  Upload,
  Plus,
  LogOut,
  Search,
  Trash2,
  Share2,
  Pencil,
  Download,
  Info,
  RotateCcw,
  X,
  LayoutGrid,
  List,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { formatBytes, validateUpload, PAGE_SIZE } from "@/lib/rules";
import type { Grant } from "@/lib/access";
type Item = {
  id: string;
  user_id: string;
  name: string;
  parent_id: string | null;
  folder_id: string | null;
  description: string;
  mime_type: string;
  size: number;
  created_at: string;
  deleted_at: string | null;
  trash_root: string | null;
  permission: "owner" | "editor" | "viewer";
};
type Data = {
  profile: { display_name: string; deleting: boolean };
  folders: Item[];
  files: Item[];
  shares: Grant[];
  used: number;
};
type Modal = {
  mode: "folder" | "file" | "share" | "preview";
  item?: Item;
  folder?: boolean;
} | null;
const initial: Data = {
  profile: { display_name: "Kullanıcı", deleting: false },
  folders: [],
  files: [],
  shares: [],
  used: 0,
};
const nav = {
  mine: "Dosyalarım",
  shared: "Benimle paylaşılanlar",
  trash: "Çöp kutusu",
  profile: "Profilim",
  about: "Hakkında",
};
const date = (s: string) => new Date(s).toLocaleDateString("tr-TR");
function Preview({
  item,
  token,
  full = false,
}: {
  item: Item;
  token: string;
  full?: boolean;
}) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (!full && !item.mime_type.startsWith("image/")) return;
    let alive = true,
      object = "";
    const controller = new AbortController();
    fetch(`/api/files/${item.id}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    })
      .then(async (r) => {
        if (!r.ok) throw Error();
        return r.blob();
      })
      .then((b) => {
        object = URL.createObjectURL(b);
        if (alive) setUrl(object);
        else URL.revokeObjectURL(object);
      })
      .catch(() => {});
    return () => {
      alive = false;
      controller.abort();
      if (object) URL.revokeObjectURL(object);
    };
  }, [item.id, item.mime_type, token, full]);
  if (!url) return <FileText />;
  return item.mime_type === "application/pdf" ? (
    <iframe className="pdf-preview" title={item.name} src={url} />
  ) : (
    <img
      className={full ? "image-preview" : "thumbnail"}
      src={url}
      alt={item.name}
    />
  );
}
export default function Drive() {
  const [session, S] = useState<Session | null>(null),
    [ready, R] = useState(false),
    [data, D] = useState<Data>(initial),
    [view, V] = useState<keyof typeof nav>("mine"),
    [folder, F] = useState<string | null>(null);
  const [busy, B] = useState(false),
    [message, M] = useState(""),
    [search, Q] = useState(""),
    [kind, K] = useState("all"),
    [sort, O] = useState("date"),
    [grid, G] = useState(false),
    [page, P] = useState(0),
    [progress, U] = useState<number | null>(null);
  const [register, Reg] = useState(false),
    [email, E] = useState(""),
    [password, Pass] = useState(""),
    [display, Display] = useState("");
  const [modal, Modal] = useState<Modal>(null),
    [name, N] = useState(""),
    [desc, Desc] = useState(""),
    [parent, Parent] = useState(""),
    [recipient, Recipient] = useState(""),
    [permission, Permission] = useState("viewer");
  const dialog = useRef<HTMLDialogElement>(null),
    picker = useRef<HTMLInputElement>(null),
    generation = useRef(0),
    uid = session?.user.id,
    token = session?.access_token;
  const api = useCallback(
    async (path: string, body?: unknown) => {
      const r = await fetch(path, {
        method: body ? "POST" : "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          ...(body ? { "Content-Type": "application/json" } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      const j = await r.json();
      if (!r.ok) throw Error(j.error);
      return j;
    },
    [token],
  );
  const load = useCallback(async () => {
    if (!token) return;
    const n = ++generation.current;
    try {
      const j = await api("/api/drive");
      if (n === generation.current) {
        D(j);
        Display(j.profile.display_name);
      }
    } catch (e) {
      M((e as Error).message);
    }
  }, [api, token]);
  useEffect(() => {
    if (!supabase) {
      R(true);
      return;
    }
    supabase.auth.getSession().then(({ data }) => {
      S(data.session);
      R(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => {
      S(s);
      if (!s) {
        generation.current++;
        D(initial);
        F(null);
        V("mine");
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    P(0);
  }, [view, folder, search, sort, kind]);
  useEffect(() => {
    if (modal) dialog.current?.showModal();
    else dialog.current?.close();
  }, [modal]);
  async function run(fn: () => Promise<void>) {
    B(true);
    M("");
    try {
      await fn();
      await load();
    } catch (e) {
      const m = (e as Error).message;
      M(m?.includes("Invalid login") ? "E-posta veya şifre hatalı." : m);
    } finally {
      B(false);
    }
  }
  const command = (op: string, payload: Record<string, unknown> = {}) =>
    api("/api/drive", { op, data: payload });
  function navigate(id: string | null, v = view) {
    F(id);
    V(v);
    Q("");
    K("all");
  }
  function open(
    mode: NonNullable<Modal>["mode"],
    item?: Item,
    isFolder = false,
  ) {
    M("");
    N(item?.name || "");
    Desc(item?.description || "");
    Parent(
      item
        ? isFolder
          ? item.parent_id || ""
          : item.folder_id || ""
        : folder || "",
    );
    Recipient("");
    Permission("viewer");
    Modal({ mode, item, folder: isFolder });
  }
  async function login(e: React.FormEvent) {
    e.preventDefault();
    await run(async () => {
      if (!supabase) throw Error("Bağlantı yapılandırılmadı.");
      const result = register
        ? await supabase.auth.signUp({
            email,
            password,
            options: {
              data: { display_name: display },
              emailRedirectTo: location.origin,
            },
          })
        : await supabase.auth.signInWithPassword({ email, password });
      if (result.error) throw result.error;
      if (register && !result.data.session)
        M("E-posta adresine gönderilen doğrulama bağlantısını açabilirsin.");
      Pass("");
    });
  }
  async function demo(which: string) {
    await run(async () => {
      const r = await fetch("/api/demo", { method: "POST" });
      const j = await r.json();
      if (!r.ok) throw Error(j.error);
      const login = await supabase!.auth.signInWithPassword({
        email: `${which}@demo.com`,
        password: "Demo1234",
      });
      if (login.error) throw login.error;
    });
  }
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!modal) return;
    await run(async () => {
      await command(
        modal.mode === "share"
          ? "share_save"
          : modal.mode === "folder"
            ? "folder_save"
            : "file_save",
        {
          id: modal.item?.id,
          name,
          description: desc,
          parent_id: parent || null,
          folder_id: parent || null,
          kind: modal.folder ? "folder" : "file",
          email: recipient,
          permission,
        },
      );
      if (modal.mode !== "share") Modal(null);
      M("Kaydedildi.");
    });
  }
  async function upload(list: FileList | null) {
    if (!list || busy) return;
    await run(async () => {
      try {
        for (const file of Array.from(list)) {
          const error = validateUpload(file);
          if (error) throw Error(error);
          if (!/\.(jpe?g|png|webp|pdf)$/i.test(file.name))
            throw Error("JPG, PNG, WEBP veya PDF seçin.");
          await new Promise<void>((resolve, reject) => {
            const x = new XMLHttpRequest();
            x.open("POST", "/api/upload");
            x.setRequestHeader("Authorization", `Bearer ${token}`);
            x.upload.onprogress = (e) => {
              if (e.lengthComputable) U(Math.round((e.loaded / e.total) * 100));
            };
            x.onerror = () => reject(Error("Yükleme bağlantısı kesildi."));
            x.onload = () => {
              try {
                const j = JSON.parse(x.responseText);
                if (x.status >= 400) reject(Error(j.error));
                else resolve();
              } catch {
                reject(Error("Yükleme tamamlanamadı."));
              }
            };
            const f = new FormData();
            f.set("file", file);
            if (folder) f.set("folder_id", folder);
            U(0);
            x.send(f);
          });
        }
        M("Dosyalar yüklendi.");
      } finally {
        U(null);
        if (picker.current) picker.current.value = "";
      }
    });
  }
  async function download(i: Item) {
    await run(async () => {
      const r = await fetch(`/api/files/${i.id}?download=1`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!r.ok) throw Error((await r.json()).error);
      const u = URL.createObjectURL(await r.blob()),
        a = document.createElement("a");
      a.href = u;
      a.download = i.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(u), 10000);
    });
  }
  const current = data.folders.find((f) => f.id === folder),
    writable = !folder || current?.permission !== "viewer";
  const matching = (i: Item) =>
    i.name
      .toLocaleLowerCase("tr")
      .includes(search.trim().toLocaleLowerCase("tr"));
  const shared = new Set(
    data.shares.filter((s) => s.recipient_id === uid).map((s) => s.target_id),
  );
  const folders = data.folders.filter(
    (i) =>
      !i.deleted_at &&
      matching(i) &&
      (folder
        ? i.parent_id === folder
        : view === "shared"
          ? i.user_id !== uid && shared.has(i.id)
          : i.user_id === uid && !i.parent_id),
  );
  const allFiles = data.files
    .filter(
      (i) =>
        !i.deleted_at &&
        matching(i) &&
        (kind === "all" ||
          (kind === "image" && i.mime_type.startsWith("image/")) ||
          (kind === "pdf" && i.mime_type === "application/pdf")) &&
        (folder
          ? i.folder_id === folder
          : view === "shared"
            ? i.user_id !== uid && shared.has(i.id)
            : i.user_id === uid && !i.folder_id),
    )
    .sort((a, b) =>
      sort === "name"
        ? a.name.localeCompare(b.name, "tr")
        : sort === "size"
          ? b.size - a.size
          : b.created_at.localeCompare(a.created_at),
    );
  const files = allFiles.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const trash = [
    ...data.folders.map((i) => ({ ...i, isFolder: true })),
    ...data.files.map((i) => ({ ...i, isFolder: false })),
  ].filter((i) => i.user_id === uid && i.deleted_at && i.trash_root === i.id);
  const crumbs: Item[] = [];
  let c = current;
  const visited = new Set<string>();
  while (c && !visited.has(c.id)) {
    visited.add(c.id);
    crumbs.unshift(c);
    c = data.folders.find((f) => f.id === c?.parent_id);
  }
  const notice = message && (
    <div className="notice" role="status">
      <Info size={18} />
      <span>{message}</span>
      <button aria-label="Bildirimi kapat" onClick={() => M("")}>
        <X size={16} />
      </button>
    </div>
  );
  function actions(i: Item, isFolder: boolean) {
    return (
      <div className="actions">
        <button
          title="Detay ve önizleme"
          onClick={() => open("preview", i, isFolder)}
        >
          <Info size={17} />
        </button>
        {!isFolder && (
          <button title="İndir" disabled={busy} onClick={() => download(i)}>
            <Download size={17} />
          </button>
        )}
        {i.permission !== "viewer" && (
          <button
            title="Düzenle"
            disabled={busy}
            onClick={() => open(isFolder ? "folder" : "file", i, isFolder)}
          >
            <Pencil size={17} />
          </button>
        )}
        {i.permission === "owner" && (
          <>
            <button title="Paylaş" onClick={() => open("share", i, isFolder)}>
              <Share2 size={17} />
            </button>
            <button
              title="Çöpe taşı"
              disabled={busy}
              onClick={() => {
                if (confirm(`“${i.name}” ve içeriği çöp kutusuna taşınsın mı?`))
                  run(async () => {
                    await command("trash", {
                      id: i.id,
                      kind: isFolder ? "folder" : "file",
                    });
                    M("Çöp kutusuna taşındı.");
                  });
              }}
            >
              <Trash2 size={17} />
            </button>
          </>
        )}
      </div>
    );
  }
  if (!ready) return <main className="center">Mini Drive açılıyor…</main>;
  if (!session)
    return (
      <main className="auth-shell">
        <section className="intro">
          <div className="brand">
            <span className="brand-icon">
              <Cloud />
            </span>
            mini<span>drive</span>
          </div>
          <div>
            <span className="eyebrow">DAHA AZ KARMAŞA, DAHA ÇOK ALAN</span>
            <h1>
              Dosyaların için
              <br />
              küçük bir yer.
              <br />
              <em>Büyük bir rahatlık.</em>
            </h1>
            <p>Belgelerini düzenle, paylaş, birlikte çalış.</p>
          </div>
          <small>BTÖ-303 · Mini Drive</small>
        </section>
        <section className="auth-panel">
          <div className="auth-card">
            <h2>{register ? "Kendine yer aç." : "Tekrar hoş geldin."}</h2>
            {notice}
            <form onSubmit={login}>
              {register && (
                <label>
                  Ad soyad
                  <input
                    required
                    maxLength={100}
                    value={display}
                    onChange={(e) => Display(e.target.value)}
                  />
                </label>
              )}
              <label>
                E-posta
                <input
                  type="email"
                  required
                  value={email}
                  autoComplete="email"
                  onChange={(e) => E(e.target.value)}
                />
              </label>
              <label>
                Şifre
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  autoComplete={register ? "new-password" : "current-password"}
                  onChange={(e) => Pass(e.target.value)}
                />
              </label>
              <button className="primary full" disabled={busy}>
                {busy ? "İşleniyor…" : register ? "Hesap oluştur" : "Giriş yap"}
              </button>
            </form>
            <p className="switch">
              <button onClick={() => Reg(!register)}>
                {register ? "Giriş yap" : "Kayıt ol"}
              </button>
            </p>
            <div className="demo-box">
              <h3>Demo hesaplar</h3>
              <p>
                Şifre: <strong>Demo1234</strong>
              </p>
              <button
                className="secondary"
                disabled={busy}
                onClick={() => demo("a")}
              >
                A — a@demo.com
              </button>
              <button
                className="secondary"
                disabled={busy}
                onClick={() => demo("b")}
              >
                B — b@demo.com
              </button>
              <small>Ortak demo alanına kişisel dosya yüklemeyin.</small>
            </div>
          </div>
        </section>
      </main>
    );
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="/">
          <span className="brand-icon">
            <Cloud />
          </span>
          mini<span>drive</span>
        </a>
        <nav className="app-nav">
          {Object.entries(nav).map(([id, label]) => (
            <button
              key={id}
              className={`nav-item ${id === view ? "active" : ""}`}
              onClick={() => navigate(null, id as keyof typeof nav)}
            >
              {label}
            </button>
          ))}
        </nav>
        <div className="storage">
          <strong>{formatBytes(data.used)} / 20 MB</strong>
          <progress value={data.used} max={20971520} />
          <p>Çöp kutusu kotaya dahildir.</p>
        </div>
        <div className="account">
          <div>
            <strong>{data.profile.display_name}</strong>
            <small>{session.user.email}</small>
          </div>
          <button title="Çıkış yap" onClick={() => supabase?.auth.signOut()}>
            <LogOut size={18} />
          </button>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          {nav[view]}
          <span>{busy ? "İşleniyor…" : "Mini Drive"}</span>
        </header>
        <main className="content">
          <div className="page-title">
            <div>
              <span className="mini-label">SANA AİT BİR ALAN</span>
              <h1>
                {current?.name || nav[view]}
                <span>.</span>
              </h1>
              <p>
                {current?.permission === "viewer"
                  ? "Görüntüleyici erişimi"
                  : "Düzenle, paylaş, güvenle sakla."}
              </p>
            </div>
            {["mine", "shared"].includes(view) && writable && (
              <button
                className="secondary"
                disabled={busy}
                onClick={() => open("folder")}
              >
                <Plus size={18} /> Yeni klasör
              </button>
            )}
          </div>
          {notice}
          {view === "profile" ? (
            <section className="panel">
              <h2>Profil ve kota</h2>
              <p>{session.user.email}</p>
              <p>{formatBytes(data.used)} / 20 MB kullanılıyor.</p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  run(async () => {
                    await command("profile_save", { name: display });
                    M("Profil güncellendi.");
                  });
                }}
              >
                <label>
                  Ad soyad
                  <input
                    required
                    maxLength={100}
                    value={display}
                    onChange={(e) => Display(e.target.value)}
                  />
                </label>
                <button className="primary" disabled={busy}>
                  Profili kaydet
                </button>
              </form>
              <hr />
              <h3>Hesabı sil</h3>
              <p>
                Hesabın, klasörlerin ve buluttaki dosyaların kalıcı olarak
                silinir.
              </p>
              <button
                className="secondary danger"
                disabled={busy}
                onClick={() => {
                  if (
                    confirm(
                      "Hesabınız ve tüm dosyalarınız kalıcı olarak silinsin mi?",
                    )
                  )
                    run(async () => {
                      await command("account_delete");
                      await supabase?.auth.signOut();
                    });
                }}
              >
                Hesabımı kalıcı olarak sil
              </button>
            </section>
          ) : view === "about" ? (
            <section className="panel">
              <h2>Neden Supabase Storage?</h2>
              <p>
                Dosyaları Vercel’in geçici diski yerine kalıcı ve özel Supabase
                Storage deposunda tutuyorum; dosya bilgileri aynı projenin
                PostgreSQL veritabanında saklanıyor. Bu seçim, kullanıcı
                yetkileriyle dosya erişimini birlikte yönetmeyi ve dosyaları
                sunucuda doğruladıktan sonra depolamayı kolaylaştırıyor.
              </p>
              <h3>Ek özellikler</h3>
              <p>
                Ana ekrandaki arama, tür filtresi ve ızgara/liste görünümü
                dosyalarını hızlıca bulmanı sağlar.
              </p>
              <p>
                JPG, PNG, WEBP, PDF · Dosya başına 3 MB · Kullanıcı başına 20 MB
              </p>
            </section>
          ) : view === "trash" ? (
            <section className="panel">
              <div className="section-label">
                <h2>Silinen öğeler</h2>
                <button
                  className="secondary"
                  disabled={busy || !trash.length}
                  onClick={() => {
                    if (confirm("Çöp kutusu kalıcı olarak boşaltılsın mı?"))
                      run(async () => {
                        await command("empty_trash");
                        M("Çöp kutusu boşaltıldı.");
                      });
                  }}
                >
                  Çöpü boşalt
                </button>
              </div>
              {trash.length ? (
                trash.map((i) => (
                  <article className="trash-row" key={i.id}>
                    <div>
                      <strong>{i.name}</strong>
                      <small>
                        {i.isFolder ? "Klasör" : "Dosya"} · Silinme:{" "}
                        {date(i.deleted_at!)}
                      </small>
                    </div>
                    <button
                      className="secondary"
                      disabled={busy}
                      onClick={() =>
                        run(async () => {
                          await command("restore", {
                            id: i.id,
                            kind: i.isFolder ? "folder" : "file",
                          });
                          M("Geri yüklendi.");
                        })
                      }
                    >
                      <RotateCcw size={16} /> Geri yükle
                    </button>
                    <button
                      className="secondary danger"
                      disabled={busy}
                      onClick={() => {
                        if (confirm("Bu öğe kalıcı olarak silinsin mi?"))
                          run(async () => {
                            await command("purge", {
                              id: i.id,
                              kind: i.isFolder ? "folder" : "file",
                            });
                            M("Kalıcı olarak silindi.");
                          });
                      }}
                    >
                      Kalıcı sil
                    </button>
                  </article>
                ))
              ) : (
                <div className="empty">Çöp kutusu boş.</div>
              )}
            </section>
          ) : (
            <>
              <input
                ref={picker}
                type="file"
                multiple
                accept=".jpg,.jpeg,.png,.webp,.pdf"
                hidden
                onChange={(e) => upload(e.target.files)}
              />
              {writable && (
                <div
                  className="dropzone"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    upload(e.dataTransfer.files);
                  }}
                >
                  <span className="upload-icon">
                    <Upload />
                  </span>
                  <div>
                    <h3>
                      {progress === null
                        ? "Dosyalarını buraya bırak"
                        : `Yükleniyor: %${progress}`}
                    </h3>
                    <p>JPG, PNG, WEBP, PDF · En fazla 3 MB / dosya</p>
                    {progress !== null && (
                      <progress
                        value={progress}
                        max={100}
                        aria-label="Yükleme ilerlemesi"
                      />
                    )}
                  </div>
                  <button
                    className="secondary"
                    disabled={busy}
                    onClick={() => picker.current?.click()}
                  >
                    Dosya seç
                  </button>
                </div>
              )}
              <div className="toolbar">
                <div className="search">
                  <Search size={18} />
                  <input
                    aria-label="Ara"
                    placeholder="Bu klasörde ara…"
                    value={search}
                    onChange={(e) => Q(e.target.value)}
                  />
                </div>
                <select
                  aria-label="Dosya türü"
                  value={kind}
                  onChange={(e) => K(e.target.value)}
                >
                  <option value="all">Tüm türler</option>
                  <option value="image">Görseller</option>
                  <option value="pdf">PDF</option>
                </select>
                <select
                  aria-label="Sıralama"
                  value={sort}
                  onChange={(e) => O(e.target.value)}
                >
                  <option value="date">En yeni</option>
                  <option value="name">Ada göre</option>
                  <option value="size">Boyuta göre</option>
                </select>
                <div className="view-switch">
                  <button
                    aria-label="Liste görünümü"
                    onClick={() => G(false)}
                    className={!grid ? "selected" : ""}
                  >
                    <List size={18} />
                  </button>
                  <button
                    aria-label="Izgara görünümü"
                    onClick={() => G(true)}
                    className={grid ? "selected" : ""}
                  >
                    <LayoutGrid size={18} />
                  </button>
                </div>
              </div>
              <nav className="breadcrumbs">
                <button onClick={() => navigate(null)}>
                  {view === "shared" ? "Benimle paylaşılanlar" : "Ana klasör"}
                </button>
                {crumbs.map((i) => (
                  <span key={i.id}>
                    › <button onClick={() => navigate(i.id)}>{i.name}</button>
                  </span>
                ))}
              </nav>
              <div className="folder-grid">
                {folders.map((i) => (
                  <article className="folder-card" key={i.id}>
                    <button
                      className="folder-open"
                      onClick={() => navigate(i.id)}
                    >
                      <FolderIcon />
                      <strong>{i.name}</strong>
                      <small>{date(i.created_at)}</small>
                    </button>
                    {actions(i, true)}
                  </article>
                ))}
              </div>
              <div className="section-label">
                <h2>Dosyalar</h2>
                <span>{allFiles.length} dosya</span>
              </div>
              <div className={grid ? "file-grid" : "file-list"}>
                {files.map((i) => (
                  <article
                    className={grid ? "file-card" : "file-row"}
                    key={i.id}
                  >
                    <button
                      className={grid ? "file-preview" : "file-mini"}
                      onClick={() => open("preview", i)}
                    >
                      <Preview item={i} token={token!} />
                    </button>
                    <div className="file-meta">
                      <button
                        className="file-title"
                        onClick={() => open("preview", i)}
                      >
                        {i.name}
                      </button>
                      <small>
                        {i.mime_type} · {formatBytes(i.size)} ·{" "}
                        {date(i.created_at)}
                      </small>
                    </div>
                    {actions(i, false)}
                  </article>
                ))}
              </div>
              {!files.length && <div className="empty">Henüz dosya yok.</div>}
              {allFiles.length > PAGE_SIZE && (
                <div className="pagination">
                  <span>
                    {page + 1} / {Math.ceil(allFiles.length / PAGE_SIZE)}
                  </span>
                  <button
                    className="secondary"
                    disabled={!page}
                    onClick={() => P(page - 1)}
                  >
                    Önceki
                  </button>
                  <button
                    className="secondary"
                    disabled={(page + 1) * PAGE_SIZE >= allFiles.length}
                    onClick={() => P(page + 1)}
                  >
                    Sonraki
                  </button>
                </div>
              )}
            </>
          )}
          <footer>
            Mini Drive<span>Az karmaşa. Daha çok alan.</span>
          </footer>
        </main>
      </div>
      <dialog
        ref={dialog}
        onCancel={(e) => {
          if (busy) e.preventDefault();
          else Modal(null);
        }}
      >
        <div className="dialog-inner">
          <div className="dialog-heading">
            <h2>
              {modal?.mode === "share"
                ? "Paylaşımı yönet"
                : modal?.mode === "preview"
                  ? "Detay ve önizleme"
                  : modal?.mode === "folder"
                    ? "Klasör"
                    : "Dosyayı düzenle"}
            </h2>
            <button
              aria-label="Kapat"
              disabled={busy}
              onClick={() => Modal(null)}
            >
              <X />
            </button>
          </div>
          {notice}
          {modal?.mode === "preview" && modal.item ? (
            <div className="details">
              <h3>{modal.item.name}</h3>
              {modal.folder ? (
                <button
                  className="primary"
                  onClick={() => {
                    navigate(modal.item!.id);
                    Modal(null);
                  }}
                >
                  Klasörü aç
                </button>
              ) : (
                <>
                  <Preview item={modal.item} token={token!} full />
                  <p>{modal.item.description}</p>
                  <p>
                    {formatBytes(modal.item.size)} ·{" "}
                    {date(modal.item.created_at)}
                  </p>
                  <button
                    className="primary full"
                    disabled={busy}
                    onClick={() => download(modal.item!)}
                  >
                    Özgün adıyla indir
                  </button>
                </>
              )}
            </div>
          ) : (
            <form onSubmit={save}>
              {modal?.mode === "share" ? (
                <>
                  <p>Klasör paylaşımı alt klasör ve dosyalara geçer.</p>
                  <label>
                    Kayıtlı kullanıcının e-postası
                    <input
                      type="email"
                      required
                      value={recipient}
                      onChange={(e) => Recipient(e.target.value)}
                    />
                  </label>
                  <label>
                    İzin
                    <select
                      value={permission}
                      onChange={(e) => Permission(e.target.value)}
                    >
                      <option value="viewer">Görüntüleyici</option>
                      <option value="editor">Düzenleyici</option>
                    </select>
                  </label>
                </>
              ) : (
                <>
                  <label>
                    Ad
                    <input
                      required
                      maxLength={120}
                      value={name}
                      onChange={(e) => N(e.target.value)}
                    />
                  </label>
                  {modal?.mode === "file" && (
                    <label>
                      Açıklama
                      <textarea
                        maxLength={500}
                        value={desc}
                        onChange={(e) => Desc(e.target.value)}
                      />
                    </label>
                  )}
                  <label>
                    Hedef klasör
                    <select
                      value={parent}
                      onChange={(e) => Parent(e.target.value)}
                    >
                      <option value="">Ana klasör</option>
                      {data.folders
                        .filter(
                          (i) =>
                            !i.deleted_at &&
                            i.permission !== "viewer" &&
                            i.id !== modal?.item?.id,
                        )
                        .map((i) => (
                          <option value={i.id} key={i.id}>
                            {i.name}
                            {i.user_id !== uid ? " (paylaşılan)" : ""}
                          </option>
                        ))}
                    </select>
                  </label>
                </>
              )}
              <button className="primary full" disabled={busy}>
                Kaydet
              </button>
            </form>
          )}
          {modal?.mode === "share" && (
            <div className="share-list">
              {data.shares
                .filter(
                  (s) => s.owner_id === uid && s.target_id === modal.item?.id,
                )
                .map((s) => (
                  <div key={s.id}>
                    <span>{s.recipient_email}</span>
                    <select
                      aria-label={`${s.recipient_email} izni`}
                      disabled={busy}
                      value={s.permission}
                      onChange={(e) =>
                        run(async () => {
                          await command("share_save", {
                            id: modal.item!.id,
                            kind: modal.folder ? "folder" : "file",
                            email: s.recipient_email,
                            permission: e.target.value,
                          });
                        })
                      }
                    >
                      <option value="viewer">Görüntüleyici</option>
                      <option value="editor">Düzenleyici</option>
                    </select>
                    <button
                      disabled={busy}
                      onClick={() =>
                        run(async () => {
                          await command("share_delete", { id: s.id });
                        })
                      }
                    >
                      Kaldır
                    </button>
                  </div>
                ))}
            </div>
          )}
        </div>
      </dialog>
    </div>
  );
}
