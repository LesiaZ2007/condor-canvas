export type Step<O> = { fwd: O[]; inv: O[]; mergeKey?: string };

/** Undo/redo stacks. `inv` is stored in application order. */
export class History<O> {
  private undoStack: Step<O>[] = [];
  private redoStack: Step<O>[] = [];
  constructor(private limit = 500) {}

  record(fwd: O[], inv: O[], mergeKey?: string) {
    const last = this.undoStack[this.undoStack.length - 1];
    if (mergeKey && last && last.mergeKey === mergeKey && this.redoStack.length === 0) {
      last.fwd = [...last.fwd, ...fwd];
      last.inv = [...inv, ...last.inv];
    } else {
      this.undoStack.push({ fwd, inv, mergeKey });
      if (this.undoStack.length > this.limit) this.undoStack.shift();
    }
    this.redoStack = [];
  }

  /** Ends any open merge so the next apply with the same key starts a new step. */
  seal() {
    const last = this.undoStack[this.undoStack.length - 1];
    if (last) last.mergeKey = undefined;
  }

  popUndo(): Step<O> | undefined {
    const s = this.undoStack.pop();
    if (s) this.redoStack.push(s);
    return s;
  }

  popRedo(): Step<O> | undefined {
    const s = this.redoStack.pop();
    if (s) this.undoStack.push(s);
    return s;
  }

  canUndo() { return this.undoStack.length > 0; }
  canRedo() { return this.redoStack.length > 0; }
  clear() { this.undoStack = []; this.redoStack = []; }
}
