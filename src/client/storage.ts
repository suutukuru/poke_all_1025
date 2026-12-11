// localStorage は使えない環境（プライベートモード等）もあるので必ず try/catch する
const mem = new Map<string, string>();

export function load(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return mem.get(key) ?? null;
  }
}

export function save(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    mem.set(key, value);
  }
}

/** 匿名トークン：初回訪問時にブラウザで生成。サーバーにはハッシュだけが保存される */
export function anonToken(): string {
  let t = load("uroboe.anon");
  if (!t || !/^[A-Za-z0-9_-]{16,128}$/.test(t)) {
    const bytes = crypto.getRandomValues(new Uint8Array(24));
    t = btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    save("uroboe.anon", t);
  }
  return t;
}

export interface MySubmission {
  id: string;
  shareToken: string;
  pokemonName: string;
  depth: number;
  createdAt: string;
}

function loadMine(): MySubmission[] {
  try {
    const list = JSON.parse(load("uroboe.mine") ?? "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

/** 自分の投稿をブラウザに控えておく（本人削除・将来のマイページ用） */
export function rememberMySubmission(s: MySubmission) {
  const list = loadMine();
  list.unshift(s);
  save("uroboe.mine", JSON.stringify(list.slice(0, 200)));
}

/** 自分の投稿のID（新しい順） */
export function myIds(limit = 100) {
  return loadMine()
    .slice(0, limit)
    .map((s) => s.id);
}

/** 「続きが描かれたお知らせ」をどこまで見たか（ISO 時刻）。未設定なら最初から */
export function loadUpdatesSince() {
  const v = load("uroboe.updatesSince");
  return v && /^\d{4}-\d{2}-\d{2}T/.test(v) ? v : new Date(0).toISOString();
}
export function saveUpdatesSince(iso: string) {
  save("uroboe.updatesSince", iso);
}

export function isMySubmission(id: string) {
  return loadMine().some((s) => s.id === id);
}

export function forgetMySubmission(id: string) {
  save("uroboe.mine", JSON.stringify(loadMine().filter((s) => s.id !== id)));
}

/** うろ覚えモード（お手本を見ずに描く）。オンのあいだに投稿した絵に「うろ覚え」タグが付く */
export function loadFromMemory(): boolean {
  return load("uroboe.fromMemory") === "1";
}
export function saveFromMemory(v: boolean) {
  save("uroboe.fromMemory", v ? "1" : "0");
}

const ANON_RE = /^[A-Za-z0-9_-]{16,128}$/;

/** 引き継ぎコードとして正しい形か（前後の空白は取ってから見る） */
export function isAnonToken(v: string) {
  return ANON_RE.test(v);
}

/** 別の端末の引き継ぎコードを、この端末の匿名トークンにする */
export function setAnonToken(token: string) {
  save("uroboe.anon", token);
}

/** 控えている自分の絵（新しい順） */
export function mySubmissions(): MySubmission[] {
  return loadMine();
}

/** サーバーから受け取った「自分の絵」と「いいね」で、この端末の控えを作り直す（同じ人なので入れ替える） */
export function applySync(s: { mine: MySubmission[]; likes: string[] }) {
  save("uroboe.mine", JSON.stringify(s.mine.slice(0, 200)));
  save("uroboe.likes", JSON.stringify(s.likes.slice(0, 2000).reverse()));
}
