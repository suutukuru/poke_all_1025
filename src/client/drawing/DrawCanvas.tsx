import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { IMAGE_SIZE } from "../../shared/constants";

export const COLORS = [
  { value: "#222222", label: "黒" },
  { value: "#e53935", label: "赤" },
  { value: "#fb8c00", label: "オレンジ" },
  { value: "#fdd835", label: "黄" },
  { value: "#43a047", label: "緑" },
  { value: "#1e88e5", label: "青" },
  { value: "#f48fb1", label: "ピンク" },
  { value: "#795548", label: "茶" },
] as const;
export const SIZES = [
  { value: 4, label: "細" },
  { value: 10, label: "中" },
  { value: 22, label: "太" },
] as const;

type Stroke = { kind: "stroke"; color: string; size: number; points: [number, number][] } | { kind: "clear" };

export interface DrawCanvasHandle {
  canvas: HTMLCanvasElement | null;
  isEmpty: () => boolean;
}

interface Props {
  disabled?: boolean;
}

const BG = "#ffffff";

/** ペン・消しゴム・8色・太さ3段階・元に戻す・全消去。Pointer Events でマウス/タッチ/ペンに対応 */
export const DrawCanvas = forwardRef<DrawCanvasHandle, Props>(function DrawCanvas({ disabled }, ref) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Stroke[]>([]);
  const current = useRef<Extract<Stroke, { kind: "stroke" }> | null>(null);
  const [color, setColor] = useState<string>(COLORS[0].value);
  const [size, setSize] = useState<number>(SIZES[1].value);
  const [eraser, setEraser] = useState(false);
  const [, force] = useState(0);

  const ctx = () => canvasRef.current?.getContext("2d") ?? null;

  const paintBackground = useCallback(() => {
    const c = ctx();
    if (!c) return;
    c.fillStyle = BG;
    c.fillRect(0, 0, IMAGE_SIZE, IMAGE_SIZE);
  }, []);

  const drawStroke = (c: CanvasRenderingContext2D, s: Extract<Stroke, { kind: "stroke" }>, from = 0) => {
    c.strokeStyle = s.color;
    c.fillStyle = s.color;
    c.lineWidth = s.size;
    c.lineCap = "round";
    c.lineJoin = "round";
    const pts = s.points;
    if (pts.length === 1) {
      c.beginPath();
      c.arc(pts[0][0], pts[0][1], s.size / 2, 0, Math.PI * 2);
      c.fill();
      return;
    }
    c.beginPath();
    const start = Math.max(0, from - 1);
    c.moveTo(pts[start][0], pts[start][1]);
    for (let i = start + 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    c.stroke();
  };

  const redraw = useCallback(() => {
    const c = ctx();
    if (!c) return;
    paintBackground();
    let startIdx = 0;
    strokes.current.forEach((s, i) => {
      if (s.kind === "clear") startIdx = i + 1;
    });
    for (const s of strokes.current.slice(startIdx)) if (s.kind === "stroke") drawStroke(c, s);
  }, [paintBackground]);

  useEffect(() => {
    paintBackground();
  }, [paintBackground]);

  useImperativeHandle(ref, () => ({
    canvas: canvasRef.current,
    isEmpty: () => {
      let last = -1;
      strokes.current.forEach((s, i) => s.kind === "clear" && (last = i));
      return !strokes.current.slice(last + 1).some((s) => s.kind === "stroke");
    },
  }));

  // iOS Safari のピンチズーム・ダブルタップズームと、キャンバス上でのスクロールを止める
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const prevent = (e: Event) => e.preventDefault();
    el.addEventListener("touchstart", prevent, { passive: false });
    el.addEventListener("touchmove", prevent, { passive: false });
    document.addEventListener("gesturestart", prevent);
    return () => {
      el.removeEventListener("touchstart", prevent);
      el.removeEventListener("touchmove", prevent);
      document.removeEventListener("gesturestart", prevent);
    };
  }, []);

  const toCanvasPoint = (e: PointerEvent | React.PointerEvent): [number, number] => {
    const rect = canvasRef.current!.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * IMAGE_SIZE;
    const y = ((e.clientY - rect.top) / rect.height) * IMAGE_SIZE;
    return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (disabled || (e.pointerType === "mouse" && e.button !== 0)) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const s: Extract<Stroke, { kind: "stroke" }> = {
      kind: "stroke",
      color: eraser ? BG : color,
      size: eraser ? size * 2.2 : size,
      points: [toCanvasPoint(e)],
    };
    current.current = s;
    strokes.current.push(s);
    const c = ctx();
    if (c) drawStroke(c, s);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = current.current;
    if (!s || disabled) return;
    e.preventDefault();
    const events = typeof e.nativeEvent.getCoalescedEvents === "function" ? e.nativeEvent.getCoalescedEvents() : [];
    const from = s.points.length;
    for (const ev of events.length ? events : [e.nativeEvent]) s.points.push(toCanvasPoint(ev));
    const c = ctx();
    if (c) drawStroke(c, s, from);
  };

  const endStroke = () => {
    if (current.current) {
      current.current = null;
      force((n) => n + 1);
    }
  };

  useEffect(() => {
    if (disabled) endStroke();
  }, [disabled]);

  const undo = () => {
    strokes.current.pop();
    redraw();
    force((n) => n + 1);
  };
  const clearAll = () => {
    strokes.current.push({ kind: "clear" });
    redraw();
    force((n) => n + 1);
  };

  return (
    <div className="draw">
      <canvas
        ref={canvasRef}
        width={IMAGE_SIZE}
        height={IMAGE_SIZE}
        className={`draw-canvas${disabled ? " is-disabled" : ""}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endStroke}
        onPointerCancel={endStroke}
        onContextMenu={(e) => e.preventDefault()}
        aria-label="お絵描きキャンバス"
      />
      <div className="tools" aria-disabled={disabled}>
        <div className="tool-row">
          <button type="button" className={`tool${!eraser ? " is-on" : ""}`} onClick={() => setEraser(false)} disabled={disabled}>
            ✏️ ペン
          </button>
          <button type="button" className={`tool${eraser ? " is-on" : ""}`} onClick={() => setEraser(true)} disabled={disabled}>
            🧽 消しゴム
          </button>
          <button type="button" className="tool" onClick={undo} disabled={disabled || strokes.current.length === 0}>
            ↩︎ 戻す
          </button>
          <button type="button" className="tool" onClick={clearAll} disabled={disabled || strokes.current.length === 0}>
            🗑 全消去
          </button>
        </div>
        <div className="tool-row colors" role="radiogroup" aria-label="色">
          {COLORS.map((c) => (
            <button
              key={c.value}
              type="button"
              role="radio"
              aria-checked={!eraser && color === c.value}
              aria-label={c.label}
              className={`swatch${!eraser && color === c.value ? " is-on" : ""}`}
              style={{ background: c.value }}
              onClick={() => {
                setColor(c.value);
                setEraser(false);
              }}
              disabled={disabled}
            />
          ))}
        </div>
        <div className="tool-row" role="radiogroup" aria-label="太さ">
          {SIZES.map((s) => (
            <button
              key={s.value}
              type="button"
              role="radio"
              aria-checked={size === s.value}
              className={`tool size${size === s.value ? " is-on" : ""}`}
              onClick={() => setSize(s.value)}
              disabled={disabled}
            >
              <span className="dot" style={{ width: Math.max(4, s.value * 0.9), height: Math.max(4, s.value * 0.9) }} />
              {s.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
});
