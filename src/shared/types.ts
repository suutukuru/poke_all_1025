// API のレスポンス型（クライアントとサーバーで共有）

export type SubmissionStatus = "visible" | "hidden" | "deleted";

export interface PokemonRef {
  id: number; // 全国図鑑番号
  name: string;
}

export interface ThemeRef {
  slug: string;
  name: string;
}

export interface SubmissionSummary {
  id: string;
  /** どのテーマ（モード）のリレーか */
  theme: ThemeRef;
  imageUrl: string;
  pokemon: PokemonRef;
  depth: number;
  nickname: string | null;
  childCount: number;
  likeCount: number;
  /** うろ覚えのリレー（最初の1匹を描いた人が決め、続きは引き継ぐ） */
  fromMemory: boolean;
  /** 代打：非表示になった絵の穴を埋めた絵 */
  pinchHitter: boolean;
  /** 次に描くポケモンの名前（最後なら null）。共有文に使う */
  nextName: string | null;
  createdAt: string;
}

export interface SubmissionDetail extends SubmissionSummary {
  shareToken: string;
  rootId: string;
  parent: SubmissionSummary | null;
  /** 公開中の枝と、消された枝（印つき） */
  children: LineageItem[];
  hasNext: boolean;
  /** 次に描くポケモン（最後のポケモンなら null） */
  next: PokemonRef | null;
  /** 曲の中でこのポケモンが呼ばれる瞬間（YouTube）。未記録なら null */
  songMoment: { url: string; seconds: number } | null;
  /** 通報がある投稿のページには広告を出さない */
  adsAllowed: boolean;
}

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
  /** このページに並ぶ絵がすべて広告の条件を満たすか（一覧の広告に使う） */
  adsAllowed?: boolean;
}

export interface HomeData {
  progress: { posted: number; total: number };
  recent: SubmissionSummary[];
  batons: SubmissionSummary[];
  /** 穴があいたリレー */
  holes: HoleSummary[];
  /** ホームに並ぶ絵がすべて広告の条件を満たすか */
  adsAllowed: boolean;
  empty: PokemonRef[];
  longest: SubmissionSummary[];
  firstPokemon: PokemonRef | null;
  themes: ThemeInfo[];
  /** ホームの一番上に出す注目のリレー */
  featured: { longest: FeaturedRelay | null; mostPeople: FeaturedRelay | null };
}

export interface FeaturedRelay {
  rootId: string;
  /** いちばん先まで伸びている絵 */
  tip: SubmissionSummary;
  /** 何匹つながっているか */
  length: number;
  /** 何人が関わっているか */
  people: number;
}

export interface ThemeInfo {
  slug: string;
  name: string;
  description: string;
  group: "main" | "region";
  /** 匹数（0 なら準備中） */
  total: number;
  first: PokemonRef | null;
}

export interface LandingData {
  parent: SubmissionSummary;
  shareToken: string;
  hasNext: boolean;
  next: PokemonRef | null;
  adsAllowed: boolean;
}

export interface NextData {
  theme: ThemeRef;
  /** 次に描くポケモン。なんでもOKモードでは null（描く人が選ぶ） */
  pokemon: PokemonRef | null;
  /** なんでもOKモードか */
  free: boolean;
  depth: number;
  /** うろ覚えのリレーか */
  fromMemory: boolean;
  /** そのさらに次のポケモン（共有カードに「次は〇〇」と書くため） */
  following: PokemonRef | null;
}

export interface StartData {
  theme: ThemeRef;
  pokemon: PokemonRef & { generation: number };
  allowed: boolean;
  reason: string | null;
  following: PokemonRef | null;
}

export interface DexEntry extends PokemonRef {
  generation: number;
  count: number;
}

export interface PokemonPageData {
  pokemon: PokemonRef & { generation: number };
  count: number;
  startable: boolean;
  page: Page<SubmissionSummary>;
}

export interface CreateSubmissionResult {
  id: string;
  shareToken: string;
  /** 穴埋めとして入ったか（ほかの人が先に埋めていたら false で、ふつうの枝になる） */
  filled?: boolean;
  /** 描いている途中に前の絵が消されていた（消された絵の後ろにつないだので、そこは穴になる） */
  parentRemoved?: boolean;
}

export interface AdminSubmission {
  id: string;
  imageUrl: string;
  pokemon: PokemonRef;
  nickname: string | null;
  status: SubmissionStatus;
  reportCount: number;
  viewCount: number;
  /** 通報の割合（通報数 ÷ 閲覧数。閲覧が少ないときは下限の閲覧数で計算） */
  reportRate: number;
  depth: number;
  createdAt: string;
  reasons: Record<string, number>;
}

export interface PublicConfig {
  siteName: string;
  turnstileSiteKey: string;
  adsEnabled: boolean;
  adsPreview: boolean;
  adsenseClient: string;
  adsenseSlot: string;
  /** 広告枠ごとの広告ユニットID（枠のキー → ID）。ないものは adsenseSlot を使う */
  adsenseSlots: Record<string, string>;
  contactEmail: string;
  maintenance: boolean;
  allowEmptyStart: boolean;
  /** 正規のURL（SITE_ORIGIN）。共有リンクに使う。空ならいま開いているURL */
  siteOrigin: string;
}

/** リレーのつながり上の1枚。非表示の絵は画像を出さない */
export type LineageItem =
  | (SubmissionSummary & { hidden: false })
  | {
      id: string;
      hidden: true;
      /** hidden：通報を受けて確認中（運営が戻すことがある）、deleted：本人か運営が削除した */
      removed: "hidden" | "deleted";
      pokemon: PokemonRef;
      depth: number;
      fillable: boolean;
    };

/** 穴：非表示・削除になった絵のうち、後ろに続きがあって、別の人が描き直して埋められるもの */
export interface HoleSummary {
  id: string;
  theme: ThemeRef;
  pokemon: PokemonRef;
  depth: number;
  fromMemory: boolean;
  /** 穴の前の絵（1匹目の穴なら null） */
  before: SubmissionSummary | null;
  /** 穴の後ろの絵 */
  after: SubmissionSummary | null;
}

export interface HoleInfo extends HoleSummary {
  /** 埋めた絵のさらに次のポケモン（共有カード用） */
  following: PokemonRef | null;
}

export interface LineageData {
  theme: ThemeRef;
  /** 最初の絵から、この絵を通って、いちばん先まで続いている枝の最後の絵まで */
  items: LineageItem[];
  /** items の中で、いま見ている絵の位置 */
  currentIndex: number;
  /** 最後の絵の続きが描けるか（最後のポケモンでなければ true） */
  lastHasNext: boolean;
  /** 並んでいる絵がすべて広告を出してよい状態か */
  adsAllowed: boolean;
}

/** 自分の絵に続きが描かれたお知らせ */
export interface ContinuationNotice {
  /** 自分の絵 */
  parent: { id: string; pokemon: PokemonRef; depth: number };
  /** 新しく描かれた続きの数（ほかの人が描いたものだけ） */
  count: number;
  /** そのうち一番新しい続き */
  latest: SubmissionSummary;
}

/** 別の端末に引き継いだとき、その人の絵といいねをブラウザに控え直すためのデータ */
export interface MySync {
  mine: { id: string; shareToken: string; pokemonName: string; depth: number; createdAt: string }[];
  likes: string[];
}

export interface MyUpdates {
  items: ContinuationNotice[];
}

export interface LikeResult {
  liked: boolean;
  likeCount: number;
}

export interface SongMarkRow {
  order: number;
  pokemonId: number;
  name: string;
  seconds: number | null;
}

export interface SongMarksData {
  theme: string;
  videoId: string;
  items: SongMarkRow[];
}

/** 1日のまとめ（紹介画像に使う） */
export interface DailyData {
  /** 日本時間の日付 YYYY-MM-DD */
  date: string;
  /** 前の日・次の日（まとめを見られる範囲の外なら null） */
  prev: string | null;
  next: string | null;
  /** その日に投稿されて、今も公開中の絵の数 */
  count: number;
  /** その日に描いた人の数 */
  people: number;
  /** その日の絵から選んだもの（いいねの多い順、最大9枚。通報のついた絵は入れない） */
  items: SubmissionSummary[];
  /** 今いちばん長いバトン */
  longest: { length: number; themeName: string } | null;
  /** 1枚以上描かれたポケモンの数 */
  progress: { posted: number; total: number };
  /** 代わりを募集している穴の数 */
  holes: number;
}
