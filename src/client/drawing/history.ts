// 元に戻す／やり直し。変更があった範囲だけ「前」と「後」の画像を持つので、全体のコピーより軽い
export interface HistoryEntry {
  x: number;
  y: number;
  before: ImageData;
  after: ImageData;
}

const MAX_BYTES = 160 * 1024 * 1024;
const MAX_ENTRIES = 100;

export class History {
  private undoStack: HistoryEntry[] = [];
  private redoStack: HistoryEntry[] = [];
  private bytes = 0;

  private static size(e: HistoryEntry) {
    return e.before.data.byteLength + e.after.data.byteLength;
  }

  push(e: HistoryEntry) {
    this.undoStack.push(e);
    this.bytes += History.size(e);
    for (const r of this.redoStack) this.bytes -= History.size(r);
    this.redoStack = [];
    while ((this.bytes > MAX_BYTES || this.undoStack.length > MAX_ENTRIES) && this.undoStack.length > 1) {
      this.bytes -= History.size(this.undoStack.shift()!);
    }
  }

  undo() {
    const e = this.undoStack.pop();
    if (e) this.redoStack.push(e);
    return e ?? null;
  }

  redo() {
    const e = this.redoStack.pop();
    if (e) this.undoStack.push(e);
    return e ?? null;
  }

  get canUndo() {
    return this.undoStack.length > 0;
  }

  get canRedo() {
    return this.redoStack.length > 0;
  }
}
