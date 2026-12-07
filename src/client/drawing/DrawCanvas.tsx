import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { IMAGE_SIZE } from "../../shared/constants";
import { floodFill } from "./floodFill";
import { History } from "./history";
import { load, save } from "../storage";
import { Rich, t } from "../i18n";

/** 内部解像度。投稿時は IMAGE_SIZE（512）に縮小する（縮小で線がなめらかになる） */
export const CANVAS_SIZE = 1024;
const BG = "#ffffff";
const MIN_SCALE = 1;
const MAX_SCALE = 12;

export const PALETTE = [
  "#222222", "#5f5f5f", "#a3a3a3", "#ffffff",
  "#e53935", "#ff8a80", "#f48fb1", "#ad1457",
  "#fb8c00", "#fdd835", "#fff59d",
  "#43a047", "#a5d6a7", "#00897b", "#80deea",
  "#1e88e5", "#90caf9", "#3949ab", "#8e24aa",
  "#ce93d8", "#795548", "#d7a77a", "#ffe0c4",
];

export type Tool = "pen" | "eraser" | "fill" | "picker" | "hand";

/** 「絵の大きさ」調整中の状態（s：倍率、dx/dy：中心からのずれ。キャンバス座標） */
interface Xform {
  s: number;
  dx: number;
  dy: number;
}
const XFORM_MIN = 0.1;
const XFORM_MAX = 3;

export interface DrawCanvasHandle {
  /** 投稿用：512x512 に縮小したキャンバス */
  exportCanvas: () => HTMLCanvasElement;
  isEmpty: () => boolean;
  clearDraft: () => void;
}

interface Props {
  /** 下書きの自動保存キー（お題ごと） */
  draftKey?: string;
}

/**
 * 表示の拡大・回転・移動。画面上の位置 = (tx, ty) + 回転(rot) × scale × キャンバス上の位置（表示の px）。
 * キャンバスの左上が原点（.stage の transform-origin: 0 0）
 */
interface View {
  scale: number;
  tx: number;
  ty: number;
  /** 回転（ラジアン、時計回り） */
  rot: number;
}

const FIT_VIEW: View = { scale: 1, tx: 0, ty: 0, rot: 0 };
/** 2本指で回したとき、0°・90°・180°・270° にこの角度まで近ければぴったり合わせる */
const ROT_SNAP = (6 * Math.PI) / 180;

/** 点を rot だけ回す */
function rotate(x: number, y: number, rot: number) {
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  return { x: x * c - y * s, y: x * s + y * c };
}

/** 一番近い 90° の倍数に、ROT_SNAP 以内なら合わせる。角度は -180°〜180° にそろえる */
function snapRot(rot: number) {
  let r = Math.atan2(Math.sin(rot), Math.cos(rot));
  const q = Math.round(r / (Math.PI / 2)) * (Math.PI / 2);
  if (Math.abs(r - q) < ROT_SNAP) r = q;
  return Math.abs(r) < 1e-9 ? 0 : r;
}

interface Pt {
  x: number;
  y: number;
  w: number;
}

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgbToHex(r: number, g: number, b: number) {
  return "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");
}

function loadSetting<T>(key: string, fallback: T): T {
  try {
    const v = load(`uroboe.tool.${key}`);
    return v === null ? fallback : (JSON.parse(v) as T);
  } catch {
    return fallback;
  }
}
function saveSetting(key: string, v: unknown) {
  save(`uroboe.tool.${key}`, JSON.stringify(v));
}

/** お絵描きキャンバス。ペン・消しゴム・塗りつぶし・スポイト・移動、拡大縮小、元に戻す/やり直し */
export const DrawCanvas = forwardRef<DrawCanvasHandle, Props>(function DrawCanvas({ draftKey }, ref) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLCanvasElement>(null);
  const strokeRef = useRef<HTMLCanvasElement>(null);
  const history = useRef(new History());

  const [tool, setToolState] = useState<Tool>("pen");
  const [color, setColor] = useState<string>(() => loadSetting("color", "#222222"));
  const [size, setSize] = useState<number>(() => loadSetting("size", 8));
  const [eraserSize, setEraserSize] = useState<number>(() => loadSetting("eraserSize", 30));
  const [opacity, setOpacity] = useState<number>(() => loadSetting("opacity", 100));
  const [stabilizer, setStabilizer] = useState<number>(() => loadSetting("stabilizer", 1));
  const [pressure, setPressure] = useState<boolean>(() => loadSetting("pressure", true));
  const [penOnly, setPenOnly] = useState<boolean>(() => loadSetting("penOnly", false));
  const [penSeen, setPenSeen] = useState<boolean>(() => loadSetting("penSeen", false));
  /** 実際に描くのに使った色の履歴（新しい順） */
  const [used, setUsed] = useState<string[]>(() => loadSetting("used", []));
  const [view, setViewState] = useState<View>(FIT_VIEW);
  const [showSettings, setShowSettings] = useState(false);
  /** 色・太さのパネル（ふだんは閉じて、キャンバスを大きくする） */
  const [showBrush, setShowBrush] = useState(false);
  const [, setTick] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const rerender = () => setTick((n) => n + 1);

  const viewRef = useRef(view);
  const toolRef = useRef(tool);
  const spaceRef = useRef(false);
  const prevToolRef = useRef<Tool>("pen");
  useEffect(() => {
    toolRef.current = tool;
  }, [tool]);

  const setView = useCallback((v: View) => {
    const vp = viewportRef.current;
    const w = vp?.clientWidth ?? 0;
    const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, v.scale));
    const rot = v.rot;
    let next: View;
    if (scale === 1 && rot === 0) next = FIT_VIEW;
    else {
      // 絵の中心が画面から大きく外れないようにする（回転していても同じ考え方で、中心の位置で決める）
      const margin = w * 0.4;
      const half = rotate((w * scale) / 2, (w * scale) / 2, rot);
      const clamp = (c: number) => Math.min(margin + (w * scale) / 2, Math.max(w - (w * scale) / 2 - margin, c));
      const cx = clamp(v.tx + half.x);
      const cy = clamp(v.ty + half.y);
      next = { scale, rot, tx: cx - half.x, ty: cy - half.y };
    }
    viewRef.current = next;
    setViewState(next);
  }, []);

  const setTool = (t: Tool) => {
    if (t !== "picker") prevToolRef.current = t;
    setToolState(t);
  };

  // 設定の保存
  useEffect(() => saveSetting("color", color), [color]);
  useEffect(() => saveSetting("size", size), [size]);
  useEffect(() => saveSetting("eraserSize", eraserSize), [eraserSize]);
  useEffect(() => saveSetting("opacity", opacity), [opacity]);
  useEffect(() => saveSetting("stabilizer", stabilizer), [stabilizer]);
  useEffect(() => saveSetting("pressure", pressure), [pressure]);
  useEffect(() => saveSetting("penOnly", penOnly), [penOnly]);
  useEffect(() => saveSetting("penSeen", penSeen), [penSeen]);
  useEffect(() => saveSetting("used", used), [used]);

  const mainCtx = () => mainRef.current!.getContext("2d", { willReadFrequently: true })!;

  // ---------- 下書きの自動保存 ----------
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scheduleDraftSave = useCallback(() => {
    if (!draftKey) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      try {
        save(`uroboe.draft.${draftKey}`, mainRef.current!.toDataURL("image/webp", 0.92));
      } catch {
        /* 容量オーバー等は諦める */
      }
    }, 1200);
  }, [draftKey]);

  useEffect(() => {
    const c = mainCtx();
    c.fillStyle = BG;
    c.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    if (!draftKey) return;
    const data = load(`uroboe.draft.${draftKey}`);
    if (!data || !data.startsWith("data:image/")) return;
    const img = new Image();
    img.onload = () => {
      c.drawImage(img, 0, 0, CANVAS_SIZE, CANVAS_SIZE);
      setNotice(t("draw.resumed"));
      setTimeout(() => setNotice(null), 2500);
    };
    img.src = data;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftKey]);

  const afterChange = () => {
    rerender();
    scheduleDraftSave();
  };

  // ---------- 外部API ----------
  useImperativeHandle(ref, () => ({
    exportCanvas: () => {
      const out = document.createElement("canvas");
      out.width = IMAGE_SIZE;
      out.height = IMAGE_SIZE;
      const c = out.getContext("2d")!;
      c.imageSmoothingEnabled = true;
      c.imageSmoothingQuality = "high";
      c.drawImage(mainRef.current!, 0, 0, IMAGE_SIZE, IMAGE_SIZE);
      return out;
    },
    isEmpty: () => {
      const probe = document.createElement("canvas");
      probe.width = 128;
      probe.height = 128;
      const c = probe.getContext("2d", { willReadFrequently: true })!;
      c.drawImage(mainRef.current!, 0, 0, 128, 128);
      const d = c.getImageData(0, 0, 128, 128).data;
      for (let i = 0; i < d.length; i += 4) if (d[i] < 245 || d[i + 1] < 245 || d[i + 2] < 245) return false;
      return true;
    },
    clearDraft: () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      if (draftKey) save(`uroboe.draft.${draftKey}`, "");
    },
  }));

  // ---------- 色 ----------
  const pickColor = (c: string) => {
    setColor(c);
    if (toolRef.current === "eraser" || toolRef.current === "picker" || toolRef.current === "hand") setTool("pen");
  };

  /** 描いたり塗ったりしたときに、その色を「使った色」に記録する */
  const recordUsed = (c: string) => setUsed((u) => [c, ...u.filter((x) => x !== c)].slice(0, 12));

  // ---------- 描画（ストローク） ----------
  const stroke = useRef<{
    pointerId: number;
    pts: Pt[];
    smooth: { x: number; y: number } | null;
    lastRaw: { x: number; y: number; w: number } | null;
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
    startedAt: number;
    erase: boolean;
    /** ペン（Apple Pencil など）で描いているか */
    pen: boolean;
    /** 直前の太さ（筆圧の変化をなめらかにするため） */
    lastW: number | null;
  } | null>(null);

  /** 表示の原点（キャンバスの枠の内側の左上）の画面上の位置 */
  const stageOrigin = () => {
    const vp = viewportRef.current!;
    const r = vp.getBoundingClientRect();
    return { x: r.left + vp.clientLeft, y: r.top + vp.clientTop };
  };
  /** 画面上の位置 → 表示の座標（拡大・回転する前の、枠の内側の px） */
  const toStage = (clientX: number, clientY: number, v: View = viewRef.current) => {
    const o = stageOrigin();
    const p = rotate(clientX - o.x - v.tx, clientY - o.y - v.ty, -v.rot);
    return { x: p.x / v.scale, y: p.y / v.scale };
  };
  const toCanvas = (clientX: number, clientY: number) => {
    const p = toStage(clientX, clientY);
    const k = CANVAS_SIZE / viewportRef.current!.clientWidth;
    return { x: p.x * k, y: p.y * k };
  };
  /** 表示の座標 local が、画面上の位置 at（原点からの px）に来るような view */
  const viewKeeping = (local: { x: number; y: number }, at: { x: number; y: number }, scale: number, rot: number): View => {
    const p = rotate(local.x * scale, local.y * scale, rot);
    return { scale, rot, tx: at.x - p.x, ty: at.y - p.y };
  };

  /**
   * 線の太さ。ペンで筆圧がオンのときは筆圧に応じて変える。
   * ・ペン先が触れた瞬間と離れる瞬間は筆圧が 0 と報告されることがあるので、そのときは直前の太さを使う
   *   （0 を「筆圧なし」として最大の太さにすると、描き始めと描き終わりに玉ができる）
   * ・太さが急に変わると線がでこぼこになるので、少しずつ追いかける
   */
  const widthFor = (e: PointerEvent, s: { erase: boolean; pen: boolean; lastW: number | null }) => {
    if (s.erase) return eraserSize;
    if (!(pressure && s.pen)) return size;
    const p = e.pressure;
    if (!(p > 0)) return s.lastW ?? size * 0.3;
    const target = size * (0.15 + 0.85 * Math.min(1, p * 1.2));
    const w = s.lastW === null ? target : s.lastW + (target - s.lastW) * 0.3;
    s.lastW = w;
    return w;
  };

  const drawSegment = (s: NonNullable<typeof stroke.current>) => {
    const c = strokeRef.current!.getContext("2d")!;
    const p = s.pts;
    const n = p.length;
    c.fillStyle = c.strokeStyle = s.erase ? BG : color;
    c.lineCap = "round";
    c.lineJoin = "round";
    if (n === 1) {
      c.beginPath();
      c.arc(p[0].x, p[0].y, p[0].w / 2, 0, Math.PI * 2);
      c.fill();
      return;
    }
    // 点と点の中間を結ぶ2次曲線でなめらかにつなぐ
    const a = n >= 3 ? { x: (p[n - 3].x + p[n - 2].x) / 2, y: (p[n - 3].y + p[n - 2].y) / 2 } : p[n - 2];
    const ctrl = p[n - 2];
    const b = { x: (p[n - 2].x + p[n - 1].x) / 2, y: (p[n - 2].y + p[n - 1].y) / 2 };
    c.lineWidth = (p[n - 2].w + p[n - 1].w) / 2;
    c.beginPath();
    c.moveTo(a.x, a.y);
    c.quadraticCurveTo(ctrl.x, ctrl.y, b.x, b.y);
    c.stroke();
  };

  const addPoint = (e: PointerEvent) => {
    const s = stroke.current!;
    const raw = toCanvas(e.clientX, e.clientY);
    const w = widthFor(e, s);
    s.lastRaw = { ...raw, w };
    // 手ぶれ補正：前の位置からゆっくり追いかける
    const k = [0, 0.45, 0.7, 0.85][stabilizer] ?? 0;
    const sm = s.smooth ? { x: s.smooth.x + (raw.x - s.smooth.x) * (1 - k), y: s.smooth.y + (raw.y - s.smooth.y) * (1 - k) } : raw;
    s.smooth = sm;
    const last = s.pts[s.pts.length - 1];
    if (last && Math.hypot(sm.x - last.x, sm.y - last.y) < 0.6) return;
    s.pts.push({ x: sm.x, y: sm.y, w });
    s.minX = Math.min(s.minX, sm.x - w);
    s.minY = Math.min(s.minY, sm.y - w);
    s.maxX = Math.max(s.maxX, sm.x + w);
    s.maxY = Math.max(s.maxY, sm.y + w);
    // ペンは触れた瞬間に点を打たない（点はタップだけのときに最後に打つ）
    if (!(s.pen && s.pts.length === 1)) drawSegment(s);
  };

  const beginStroke = (e: PointerEvent, erase: boolean) => {
    const p = toCanvas(e.clientX, e.clientY);
    const w = erase ? eraserSize : size;
    stroke.current = {
      pen: e.pointerType === "pen",
      lastW: null,
      pointerId: e.pointerId,
      pts: [],
      smooth: null,
      lastRaw: null,
      minX: p.x - w,
      minY: p.y - w,
      maxX: p.x + w,
      maxY: p.y + w,
      startedAt: performance.now(),
      erase,
    };
    const sc = strokeRef.current!;
    sc.style.opacity = erase ? "1" : String(opacity / 100);
    addPoint(e);
  };

  const cancelStroke = () => {
    const sc = strokeRef.current!;
    sc.getContext("2d")!.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    stroke.current = null;
  };

  const commitStroke = () => {
    const s = stroke.current;
    if (!s) return;
    // 補正で遅れている分を、ペンを離した位置まで追いつかせる（線の終わりが手前で切れないように）
    if (s.lastRaw && stabilizer > 0 && s.pts.length > 0) {
      const last = s.pts[s.pts.length - 1];
      const dist = Math.hypot(s.lastRaw.x - last.x, s.lastRaw.y - last.y);
      const steps = Math.min(8, Math.ceil(dist / 4));
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        s.pts.push({ x: last.x + (s.lastRaw.x - last.x) * t, y: last.y + (s.lastRaw.y - last.y) * t, w: last.w });
        drawSegment(s);
      }
      s.minX = Math.min(s.minX, s.lastRaw.x - last.w);
      s.minY = Math.min(s.minY, s.lastRaw.y - last.w);
      s.maxX = Math.max(s.maxX, s.lastRaw.x + last.w);
      s.maxY = Math.max(s.maxY, s.lastRaw.y + last.w);
    }
    // ペンでトンと触れただけ（動かしていない）なら、ここで点を打つ
    if (s.pen && s.pts.length === 1) {
      s.pts[0].w = Math.max(s.pts[0].w, (s.erase ? eraserSize : size) * 0.5);
      drawSegment(s);
    }
    const x = Math.max(0, Math.floor(s.minX) - 2);
    const y = Math.max(0, Math.floor(s.minY) - 2);
    const w = Math.min(CANVAS_SIZE, Math.ceil(s.maxX) + 2) - x;
    const h = Math.min(CANVAS_SIZE, Math.ceil(s.maxY) + 2) - y;
    stroke.current = null;
    if (w <= 0 || h <= 0) return cancelStroke();
    const c = mainCtx();
    const before = c.getImageData(x, y, w, h);
    c.save();
    c.globalAlpha = s.erase ? 1 : opacity / 100;
    c.drawImage(strokeRef.current!, 0, 0);
    c.restore();
    history.current.push({ x, y, before, after: c.getImageData(x, y, w, h) });
    cancelStroke();
    if (!s.erase) recordUsed(color);
    afterChange();
  };

  // ---------- 塗りつぶし・スポイト ----------
  const doFill = (clientX: number, clientY: number) => {
    const p = toCanvas(clientX, clientY);
    const c = mainCtx();
    const img = c.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    const result = floodFill(img, Math.floor(p.x), Math.floor(p.y), [...hexToRgb(color), Math.round((opacity / 100) * 255)]);
    if (!result) return;
    const { x, y, w, h } = result;
    const before = c.getImageData(x, y, w, h);
    c.putImageData(img, 0, 0, x, y, w, h);
    history.current.push({ x, y, before, after: c.getImageData(x, y, w, h) });
    recordUsed(color);
    afterChange();
  };

  const doPick = (clientX: number, clientY: number) => {
    const p = toCanvas(clientX, clientY);
    const d = mainCtx().getImageData(Math.min(CANVAS_SIZE - 1, Math.max(0, Math.floor(p.x))), Math.min(CANVAS_SIZE - 1, Math.max(0, Math.floor(p.y))), 1, 1).data;
    pickColor(rgbToHex(d[0], d[1], d[2]));
    setTool(prevToolRef.current === "eraser" ? "pen" : prevToolRef.current);
  };

  // ---------- 元に戻す・やり直し・全消去 ----------
  const undo = () => {
    if (stroke.current) return;
    const e = history.current.undo();
    if (e) mainCtx().putImageData(e.before, e.x, e.y);
    afterChange();
  };
  const redo = () => {
    if (stroke.current) return;
    const e = history.current.redo();
    if (e) mainCtx().putImageData(e.after, e.x, e.y);
    afterChange();
  };
  // ブラウザ標準の confirm() は、スマホのアプリ内ブラウザ等で表示されないことがあるので、画面内で確認する
  const [confirmClear, setConfirmClear] = useState(false);
  const clearAll = () => {
    setConfirmClear(false);
    const c = mainCtx();
    const before = c.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    c.fillStyle = BG;
    c.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    history.current.push({ x: 0, y: 0, before, after: c.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE) });
    afterChange();
  };

  // ---------- 絵の大きさ調整（描いたもの全体を縮小・拡大・移動して、描くスペースを作る） ----------
  const [xform, setXformState] = useState<Xform | null>(null);
  const xformRef = useRef<Xform | null>(null);
  const xformSrc = useRef<HTMLCanvasElement | null>(null);
  const xformBefore = useRef<ImageData | null>(null);

  const renderXform = (x: Xform) => {
    const c = mainCtx();
    c.fillStyle = BG;
    c.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    const w = CANVAS_SIZE * x.s;
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = "high";
    c.drawImage(xformSrc.current!, (CANVAS_SIZE - w) / 2 + x.dx, (CANVAS_SIZE - w) / 2 + x.dy, w, w);
  };

  const setXform = (x: Xform) => {
    const lim = CANVAS_SIZE;
    const next = {
      s: Math.min(XFORM_MAX, Math.max(XFORM_MIN, x.s)),
      dx: Math.min(lim, Math.max(-lim, x.dx)),
      dy: Math.min(lim, Math.max(-lim, x.dy)),
    };
    xformRef.current = next;
    setXformState(next);
    renderXform(next);
  };

  const enterXform = () => {
    if (stroke.current || xformRef.current) return;
    const src = document.createElement("canvas");
    src.width = src.height = CANVAS_SIZE;
    src.getContext("2d")!.drawImage(mainRef.current!, 0, 0);
    xformSrc.current = src;
    xformBefore.current = mainCtx().getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    setShowSettings(false);
    setXform({ s: 1, dx: 0, dy: 0 });
  };

  const endXform = () => {
    xformRef.current = null;
    xformSrc.current = null;
    xformBefore.current = null;
    setXformState(null);
  };

  const commitXform = () => {
    const before = xformBefore.current;
    const x = xformRef.current;
    if (!before || !x) return endXform();
    if (x.s !== 1 || x.dx !== 0 || x.dy !== 0) {
      history.current.push({ x: 0, y: 0, before, after: mainCtx().getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE) });
      endXform();
      afterChange();
    } else {
      endXform();
    }
  };

  const cancelXform = () => {
    if (xformBefore.current) mainCtx().putImageData(xformBefore.current, 0, 0);
    endXform();
  };

  /** 画面上で動かした量（px） → キャンバス上で動く量（回転・拡大を戻す） */
  const canvasDelta = (dx: number, dy: number) => {
    const v = viewRef.current;
    const k = CANVAS_SIZE / viewportRef.current!.clientWidth / v.scale;
    const p = rotate(dx, dy, -v.rot);
    return { x: p.x * k, y: p.y * k };
  };

  // ---------- 拡大縮小 ----------
  const zoomAt = (factor: number, cx?: number, cy?: number) => {
    const vp = viewportRef.current!;
    const o = stageOrigin();
    const px = cx === undefined ? vp.clientWidth / 2 : cx - o.x;
    const py = cy === undefined ? vp.clientHeight / 2 : cy - o.y;
    const v = viewRef.current;
    const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, v.scale * factor));
    const local = toStage(px + o.x, py + o.y, v);
    setView(viewKeeping(local, { x: px, y: py }, scale, v.rot));
  };

  // ---------- ポインター操作（描く／2本指で拡大・移動） ----------
  const pointers = useRef(new Map<number, { x: number; y: number; type: string; at: number }>());
  /** 2本指の操作：始めたときの指の間の距離・角度と、指の真ん中の下にあった表示の座標 */
  const gesture = useRef<{ dist: number; angle: number; local: { x: number; y: number }; view: View } | null>(null);
  const pan = useRef<{ x: number; y: number; view: View; pointerId: number } | null>(null);
  const pendingTap = useRef<{ pointerId: number; x: number; y: number; tool: Tool } | null>(null);
  const blocked = useRef(false); // 2本指操作のあと、全部の指が離れるまで描かない
  const xDrag = useRef<{ pointerId: number; x: number; y: number; from: Xform } | null>(null);
  const xGesture = useRef<{ dist: number; midX: number; midY: number; from: Xform } | null>(null);

  /** 今さわっている指（ペン・マウスは入れない。拡大・移動は指だけで行う） */
  const touchPoints = () => [...pointers.current.values()].filter((p) => p.type === "touch");
  const startGesture = () => {
    const [a, b] = touchPoints();
    gesture.current = {
      dist: Math.hypot(a.x - b.x, a.y - b.y) || 1,
      angle: Math.atan2(b.y - a.y, b.x - a.x),
      local: toStage((a.x + b.x) / 2, (a.y + b.y) / 2),
      view: viewRef.current,
    };
  };

  useEffect(() => {
    const vp = viewportRef.current!;

    /** 指の記録を全部捨てる（指が離れた知らせが届かず、記録が残ったままになるのを防ぐ） */
    const dropTouches = () => {
      for (const [id, p] of pointers.current) if (p.type === "touch") pointers.current.delete(id);
      if (stroke.current && !pointers.current.has(stroke.current.pointerId)) cancelStroke();
      if (pan.current && !pointers.current.has(pan.current.pointerId)) pan.current = null;
      if (pendingTap.current && !pointers.current.has(pendingTap.current.pointerId)) pendingTap.current = null;
      gesture.current = null;
      blocked.current = false;
    };

    const onDown = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && e.button !== 0 && e.button !== 1) return;
      e.preventDefault();
      // ペンが画面にふれている（離した知らせが届かず残った古い記録は数えない）
      const penDown = [...pointers.current.values()].some((p) => p.type === "pen" && e.timeStamp - p.at < 3000);
      if (e.pointerType === "touch") {
        // ペンで描いている間の指（手のひら）は無視する
        if (penDown) return;
        // その時点で画面にふれている指がほかにない（isPrimary）なら、残っている指の記録は古いので捨てる
        if (e.isPrimary) dropTouches();
      } else if (e.pointerType === "pen") {
        // ペンを置いたら、手のひらなどの指の操作（拡大・移動）より描くのを優先する。前のペンの記録も残っていれば捨てる
        for (const [id, p] of pointers.current) if (p.type === "pen") pointers.current.delete(id);
        dropTouches();
      }
      try {
        vp.setPointerCapture(e.pointerId);
      } catch {
        /* 合成イベントなどでキャプチャできないときは無視 */
      }
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType, at: e.timeStamp });
      if (e.pointerType === "pen" && !penSeen) setPenSeen(true);

      // 絵の大きさ調整中：1本指（マウス）で移動、2本指で拡大縮小
      if (xformRef.current) {
        if (pointers.current.size >= 2) {
          const [a, b] = [...pointers.current.values()];
          xDrag.current = null;
          xGesture.current = { dist: Math.hypot(a.x - b.x, a.y - b.y) || 1, midX: (a.x + b.x) / 2, midY: (a.y + b.y) / 2, from: xformRef.current };
        } else {
          xDrag.current = { pointerId: e.pointerId, x: e.clientX, y: e.clientY, from: xformRef.current };
        }
        return;
      }

      const touchNavOnly = e.pointerType === "touch" && penOnly;
      if (touchPoints().length >= 2) {
        // 2本指：描き始めたばかりの線は取り消して、拡大・移動に切り替える
        if (stroke.current) cancelStroke();
        pendingTap.current = null;
        pan.current = null;
        blocked.current = true;
        startGesture();
        return;
      }
      if (blocked.current) return;

      const t = toolRef.current;
      if (t === "hand" || spaceRef.current || e.button === 1 || touchNavOnly) {
        pan.current = { x: e.clientX, y: e.clientY, view: viewRef.current, pointerId: e.pointerId };
        return;
      }
      if (t === "pen" || t === "eraser") beginStroke(e, t === "eraser");
      else pendingTap.current = { pointerId: e.pointerId, x: e.clientX, y: e.clientY, tool: t };
    };

    const onMove = (e: PointerEvent) => {
      if (!pointers.current.has(e.pointerId)) return;
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType, at: e.timeStamp });
      if (xformRef.current) {
        if (xGesture.current && pointers.current.size >= 2) {
          const [a, b] = [...pointers.current.values()];
          const g = xGesture.current;
          const d = canvasDelta((a.x + b.x) / 2 - g.midX, (a.y + b.y) / 2 - g.midY);
          setXform({ s: g.from.s * (Math.hypot(a.x - b.x, a.y - b.y) / g.dist), dx: g.from.dx + d.x, dy: g.from.dy + d.y });
        } else if (xDrag.current && xDrag.current.pointerId === e.pointerId) {
          const x = xDrag.current;
          const d = canvasDelta(e.clientX - x.x, e.clientY - x.y);
          setXform({ s: x.from.s, dx: x.from.dx + d.x, dy: x.from.dy + d.y });
        }
        return;
      }
      if (gesture.current && e.pointerType === "touch" && touchPoints().length >= 2) {
        // 指の間の距離で拡大縮小、指を結ぶ線の向きで回転。始めたときに指の真ん中にあったところが、いまの指の真ん中に来る
        const [a, b] = touchPoints();
        const o = stageOrigin();
        const g = gesture.current;
        const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, g.view.scale * (Math.hypot(a.x - b.x, a.y - b.y) / g.dist)));
        const rot = snapRot(g.view.rot + Math.atan2(b.y - a.y, b.x - a.x) - g.angle);
        setView(viewKeeping(g.local, { x: (a.x + b.x) / 2 - o.x, y: (a.y + b.y) / 2 - o.y }, scale, rot));
        return;
      }
      if (pan.current && pan.current.pointerId === e.pointerId) {
        const p = pan.current;
        setView({ ...p.view, tx: p.view.tx + e.clientX - p.x, ty: p.view.ty + e.clientY - p.y });
        return;
      }
      if (stroke.current && stroke.current.pointerId === e.pointerId) {
        const evs = typeof e.getCoalescedEvents === "function" ? e.getCoalescedEvents() : [];
        for (const ev of evs.length ? evs : [e]) addPoint(ev);
      }
    };

    const onUp = (e: PointerEvent) => {
      if (!pointers.current.has(e.pointerId)) return;
      pointers.current.delete(e.pointerId);
      if (stroke.current && stroke.current.pointerId === e.pointerId) {
        if (e.type === "pointercancel") cancelStroke();
        else commitStroke();
      }
      const tap = pendingTap.current;
      if (tap && tap.pointerId === e.pointerId && e.type !== "pointercancel") {
        pendingTap.current = null;
        if (Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 10) {
          if (tap.tool === "fill") doFill(e.clientX, e.clientY);
          else if (tap.tool === "picker") doPick(e.clientX, e.clientY);
        }
      }
      if (pan.current?.pointerId === e.pointerId) pan.current = null;
      if (xDrag.current?.pointerId === e.pointerId) xDrag.current = null;
      if (touchPoints().length < 2) gesture.current = null;
      if (pointers.current.size < 2) xGesture.current = null;
      if (pointers.current.size === 0) blocked.current = false;
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (xformRef.current) {
        const x = xformRef.current;
        setXform({ ...x, s: x.s * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)) });
        return;
      }
      const isTrackpadPan = !e.ctrlKey && (e.deltaX !== 0 || (e.deltaMode === 0 && Math.abs(e.deltaY) < 40));
      if (isTrackpadPan) {
        const v = viewRef.current;
        setView({ ...v, tx: v.tx - e.deltaX, ty: v.ty - e.deltaY });
      } else {
        zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), e.clientX, e.clientY);
      }
    };

    const prevent = (e: Event) => e.preventDefault();
    vp.addEventListener("pointerdown", onDown);
    vp.addEventListener("pointermove", onMove);
    vp.addEventListener("pointerup", onUp);
    vp.addEventListener("pointercancel", onUp);
    // キャプチャが外れたとき（離した知らせが来ないことがある）も、離したものとして扱う
    vp.addEventListener("lostpointercapture", onUp);
    vp.addEventListener("wheel", onWheel, { passive: false });
    vp.addEventListener("touchstart", prevent, { passive: false });
    vp.addEventListener("touchmove", prevent, { passive: false });
    document.addEventListener("gesturestart", prevent);
    return () => {
      vp.removeEventListener("pointerdown", onDown);
      vp.removeEventListener("pointermove", onMove);
      vp.removeEventListener("pointerup", onUp);
      vp.removeEventListener("pointercancel", onUp);
      vp.removeEventListener("lostpointercapture", onUp);
      vp.removeEventListener("wheel", onWheel);
      vp.removeEventListener("touchstart", prevent);
      vp.removeEventListener("touchmove", prevent);
      document.removeEventListener("gesturestart", prevent);
    };
  });

  // ---------- キーボードショートカット（PC） ----------
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA") return;
      const mod = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();
      if (xformRef.current) {
        if (k === "enter") commitXform();
        else if (k === "escape") cancelXform();
        return;
      }
      if (mod && k === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (mod && k === "y") {
        e.preventDefault();
        redo();
      } else if (mod) {
        return;
      } else if (k === " ") {
        e.preventDefault();
        spaceRef.current = true;
      } else if (k === "b" || k === "p") setTool("pen");
      else if (k === "e") setTool("eraser");
      else if (k === "g") setTool("fill");
      else if (k === "i") setTool("picker");
      else if (k === "h") setTool("hand");
      else if (k === "[") toolRef.current === "eraser" ? setEraserSize((s) => Math.max(1, s - 2)) : setSize((s) => Math.max(1, s - 1));
      else if (k === "]") toolRef.current === "eraser" ? setEraserSize((s) => Math.min(160, s + 2)) : setSize((s) => Math.min(80, s + 1));
      else if (k === "+" || k === "=") zoomAt(1.25);
      else if (k === "-") zoomAt(0.8);
      else if (k === "0") setView(FIT_VIEW);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === " ") spaceRef.current = false;
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKeyUp);
    };
  });

  const isEraser = tool === "eraser";
  const curSize = isEraser ? eraserSize : size;
  const TOOLS: { id: Tool; icon: string; label: string }[] = [
    { id: "pen", icon: "✏️", label: t("draw.tool.pen") },
    { id: "eraser", icon: "🧽", label: t("draw.tool.eraser") },
    { id: "fill", icon: "🪣", label: t("draw.tool.fill") },
    { id: "picker", icon: "💧", label: t("draw.tool.picker") },
    { id: "hand", icon: "✋", label: t("draw.tool.hand") },
  ];

  return (
    <div className="studio">
      <div className="studio-top">
        <button type="button" className="icon-btn" onClick={undo} disabled={!!xform || !history.current.canUndo} aria-label={t("draw.undo")} title={`${t("draw.undo")} (Ctrl+Z)`}>
          ↶
        </button>
        <button type="button" className="icon-btn" onClick={redo} disabled={!!xform || !history.current.canRedo} aria-label={t("draw.redo")} title={`${t("draw.redo")} (Ctrl+Shift+Z)`}>
          ↷
        </button>
        <span className="spacer" />
        <button type="button" className="icon-btn" onClick={() => zoomAt(0.8)} aria-label={t("draw.zoomOut")} title={`${t("draw.zoomOut")} (-)`}>
          −
        </button>
        <button type="button" className="zoom-label" onClick={() => setView(FIT_VIEW)} title={`${t("draw.fit")} (0)`}>
          {Math.round(view.scale * 100)}%
          {view.rot !== 0 && <span className="zoom-rot">{Math.round((view.rot * 180) / Math.PI)}°</span>}
        </button>
        <button type="button" className="icon-btn" onClick={() => zoomAt(1.25)} aria-label={t("draw.zoomIn")} title={`${t("draw.zoomIn")} (+)`}>
          ＋
        </button>
        <span className="spacer" />
        <button type="button" className="icon-btn" onClick={() => setConfirmClear((v) => !v)} disabled={!!xform} aria-label={t("draw.clear")} title={t("draw.clear")}>
          🗑
        </button>
        <button type="button" className={`icon-btn${showSettings ? " is-on" : ""}`} onClick={() => setShowSettings((v) => !v)} aria-label={t("draw.settings")} title={t("draw.settings")}>
          ⚙︎
        </button>
      </div>

      <div className="canvas-wrap">
      <div ref={viewportRef} className={`viewport tool-${xform ? "xform" : spaceRef.current ? "hand" : tool}`}>
        <div className="stage" style={{ transform: `translate(${view.tx}px, ${view.ty}px) rotate(${view.rot}rad) scale(${view.scale})` }}>
          <canvas ref={mainRef} width={CANVAS_SIZE} height={CANVAS_SIZE} className="layer" aria-label={t("draw.canvas")} />
          <canvas ref={strokeRef} width={CANVAS_SIZE} height={CANVAS_SIZE} className="layer stroke-layer" aria-hidden />
          {xform && (
            <div
              className="xform-frame"
              style={{
                left: `${(((CANVAS_SIZE - CANVAS_SIZE * xform.s) / 2 + xform.dx) / CANVAS_SIZE) * 100}%`,
                top: `${(((CANVAS_SIZE - CANVAS_SIZE * xform.s) / 2 + xform.dy) / CANVAS_SIZE) * 100}%`,
                width: `${xform.s * 100}%`,
                height: `${xform.s * 100}%`,
              }}
            />
          )}
        </div>
        {xform && <div className="xform-banner">{t("draw.xformBanner")}</div>}
        {notice && <div className="studio-notice">{notice}</div>}
      </div>
      {/* キャンバス（viewport）の外に置く：キャンバスはタッチの既定動作を止めているので、中に置くとスマホでボタンが押せない。
          覆いでキャンバスを触れなくし、覆いを押したら「やめる」と同じ */}
      {confirmClear && (
        <div className="clear-backdrop" onClick={(e) => e.target === e.currentTarget && setConfirmClear(false)}>
          <div className="clear-confirm" role="alertdialog" aria-modal="true" aria-label={t("draw.clearConfirm")}>
            <p>{t("draw.clearQ")}</p>
            <p className="fine">{t("draw.clearHint")}</p>
            <div className="row">
              <button type="button" className="btn btn-small btn-ghost" onClick={() => setConfirmClear(false)}>
                {t("draw.cancel")}
              </button>
              <button type="button" className="btn btn-small btn-danger" onClick={clearAll}>
                {t("draw.clearAll")}
              </button>
            </div>
          </div>
        </div>
      )}
      {showBrush && !xform && (
        <div className="brush-panel" role="dialog" aria-label={t("draw.brushPanel")}>
          <div className="studio-row">
            <span className="size-preview" aria-hidden>
              <span
                style={{
                  width: Math.max(2, Math.min(36, curSize / 2)),
                  height: Math.max(2, Math.min(36, curSize / 2)),
                  background: isEraser ? "#fff" : color,
                  opacity: isEraser ? 1 : opacity / 100,
                }}
              />
            </span>
            <label className="slider">
              <span>{t("draw.size", { n: curSize })}</span>
              <input
                type="range"
                min={1}
                max={isEraser ? 160 : 80}
                value={curSize}
                onChange={(e) => (isEraser ? setEraserSize : setSize)(Number(e.target.value))}
              />
            </label>
            {!isEraser && (
              <label className="slider">
                <span>{t("draw.opacity", { n: opacity })}</span>
                <input type="range" min={5} max={100} step={5} value={opacity} onChange={(e) => setOpacity(Number(e.target.value))} />
              </label>
            )}
            <button type="button" className="icon-btn brush-close" onClick={() => setShowBrush(false)} aria-label={t("common.close")} title={t("common.close")}>
              ✕
            </button>
          </div>
          <div className="palette-grid" role="radiogroup" aria-label={t("draw.colors")}>
            {PALETTE.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={c === color}
                className={`chip-color${c === color ? " is-on" : ""}`}
                style={{ background: c }}
                onClick={() => {
                  pickColor(c);
                  setShowBrush(false); // 色を選んだらすぐ描けるように閉じる
                }}
                aria-label={c}
              />
            ))}
            <label
              className={`chip-color custom-color${PALETTE.includes(color) ? "" : " is-on is-custom"}`}
              style={PALETTE.includes(color) ? undefined : { background: color }}
              title={t("draw.customColor")}
            >
              <span aria-hidden>＋</span>
              <input type="color" value={color} onChange={(e) => pickColor(e.target.value)} aria-label={t("draw.customColor")} />
            </label>
          </div>
        </div>
      )}
      </div>

      {showSettings && (
        <div className="studio-settings">
          <label>
            {t("draw.stabilizer")}
            <select value={stabilizer} onChange={(e) => setStabilizer(Number(e.target.value))}>
              <option value={0}>{t("draw.stab0")}</option>
              <option value={1}>{t("draw.stab1")}</option>
              <option value={2}>{t("draw.stab2")}</option>
              <option value={3}>{t("draw.stab3")}</option>
            </select>
          </label>
          <label className="checkbox">
            <input type="checkbox" checked={pressure} onChange={(e) => setPressure(e.target.checked)} />
            {t("draw.pressure")}
          </label>
          {penSeen && (
            <label className="checkbox">
              <input type="checkbox" checked={penOnly} onChange={(e) => setPenOnly(e.target.checked)} />
              {t("draw.penOnly")}
            </label>
          )}
          <p className="fine">
            {t("draw.help")}
          </p>
        </div>
      )}

      {xform ? (
        <div className="xform-panel">
          <p className="xform-help">
            <Rich k="draw.xformHelp" tags={{ b: (s) => <strong>{s}</strong> }} />
          </p>
          <label className="slider">
            <span>{t("draw.xformScale", { n: Math.round(xform.s * 100) })}</span>
            <input
              type="range"
              min={XFORM_MIN * 100}
              max={XFORM_MAX * 100}
              value={Math.round(xform.s * 100)}
              onChange={(e) => setXform({ ...xform, s: Number(e.target.value) / 100 })}
            />
          </label>
          <div className="xform-buttons">
            <button type="button" className="btn btn-small btn-ghost" onClick={() => setXform({ s: 1, dx: 0, dy: 0 })}>
              {t("draw.xformReset")}
            </button>
            <button type="button" className="btn btn-small btn-ghost" onClick={cancelXform}>
              {t("draw.cancel")}
            </button>
            <button type="button" className="btn btn-small" onClick={commitXform}>
              {t("draw.xformOk")}
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="studio-tools" role="toolbar" aria-label={t("draw.tools")}>
            {TOOLS.map((tl) => (
              <button
                key={tl.id}
                type="button"
                className={`tool-btn${tool === tl.id ? " is-on" : ""}`}
                onClick={() => setTool(tl.id)}
                aria-pressed={tool === tl.id}
                title={tl.label}
              >
                <span aria-hidden>{tl.icon}</span>
                <span className="tool-name">{tl.label}</span>
              </button>
            ))}
            <button type="button" className="tool-btn" onClick={enterXform} title={t("draw.xformTitle")}>
              <span aria-hidden>⤡</span>
              <span className="tool-name">{t("draw.xformTool")}</span>
            </button>
            <button
              type="button"
              className={`tool-btn brush-btn${showBrush ? " is-on" : ""}`}
              onClick={() => setShowBrush((v) => !v)}
              aria-expanded={showBrush}
              title={t("draw.brushPanel")}
            >
              <span className="brush-swatch" aria-hidden>
                <span
                  style={{
                    width: Math.max(4, Math.min(20, curSize / 3)),
                    height: Math.max(4, Math.min(20, curSize / 3)),
                    background: isEraser ? "#fff" : color,
                  }}
                />
              </span>
              <span className="tool-name">{t("draw.brushTool")}</span>
            </button>
          </div>

          {used.length > 0 && (
            <div className="used-colors">
              <span className="used-label">{t("draw.used")}</span>
              {used.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`chip-color small${c === color ? " is-on" : ""}`}
                  style={{ background: c }}
                  onClick={() => pickColor(c)}
                  aria-label={t("draw.usedColor", { c })}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
});
