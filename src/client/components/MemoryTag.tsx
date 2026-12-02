/** うろ覚えモードで描いた絵に付けるタグ */
export function MemoryTag({ big = false }: { big?: boolean }) {
  return (
    <span className={`memory-tag${big ? " big" : ""}`} title="お手本を見ずに、うろ覚えで描いた絵">
      うろ覚え
    </span>
  );
}
