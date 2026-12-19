interface Cell {
  id: string;
  rawInput: string;
  value: number;
  refs: Set<string>;
}

interface Command {
  execute(): void;
  undo(): void;
}

class SpreadsheetEngine {
  private readonly cells = new Map<string, Cell>();
  private readonly dependents = new Map<string, Set<string>>(); // upstream -> downstream
  private readonly undoStack: Command[] = [];
  private readonly redoStack: Command[] = [];

  public setCell(cellId: string, rawInput: string): void {
    const prevInput = this.cells.get(cellId)?.rawInput ?? '0';
    const cmd: Command = {
      execute: () => this.applyCellChange(cellId, rawInput),
      undo: () => this.applyCellChange(cellId, prevInput),
    };
    cmd.execute();
    this.undoStack.push(cmd);
    this.redoStack.length = 0; // Clear redo branch on new edit
  }

  public undo(): void {
    const cmd = this.undoStack.pop();
    if (!cmd) return;
    cmd.undo();
    this.redoStack.push(cmd);
  }

  public redo(): void {
    const cmd = this.redoStack.pop();
    if (!cmd) return;
    cmd.execute();
    this.undoStack.push(cmd);
  }

  public getValue(cellId: string): number {
    return this.cells.get(cellId)?.value ?? 0;
  }

  private applyCellChange(cellId: string, rawInput: string): void {
    const newRefs = this.extractRefs(rawInput);

    // 1. Cycle detection: if cellId can reach any of its newRefs downstream, cycle exists
    if (newRefs.has(cellId) || this.createsCycle(cellId, newRefs)) {
      throw new Error('Circular dependency detected for cell ' + cellId);
    }

    // 2. Detach old upstream edges
    const existing = this.cells.get(cellId);
    if (existing) {
      for (const oldRef of existing.refs) {
        this.dependents.get(oldRef)?.delete(cellId);
      }
    }

    // 3. Attach new edges
    const cell: Cell = { id: cellId, rawInput, value: 0, refs: newRefs };
    this.cells.set(cellId, cell);
    for (const ref of newRefs) {
      if (!this.dependents.has(ref)) this.dependents.set(ref, new Set());
      this.dependents.get(ref)!.add(cellId);
    }

    // 4. Recompute affected subgraph in topological order (no diamond glitches)
    for (const id of this.topologicalSubgraph(cellId)) {
      const target = this.cells.get(id);
      if (target) target.value = this.evaluateFormula(target.rawInput);
    }
  }

  private createsCycle(startId: string, newRefs: Set<string>): boolean {
    const visited = new Set<string>();
    const stack = [startId];
    while (stack.length > 0) {
      const curr = stack.pop()!;
      for (const next of this.dependents.get(curr) ?? []) {
        if (newRefs.has(next)) return true;
        if (!visited.has(next)) {
          visited.add(next);
          stack.push(next);
        }
      }
    }
    return false;
  }

  private topologicalSubgraph(rootId: string): string[] {
    // Collect reachable nodes
    const reachable = new Set<string>([rootId]);
    const queue = [rootId];
    while (queue.length > 0) {
      const curr = queue.shift()!;
      for (const dep of this.dependents.get(curr) ?? []) {
        if (!reachable.has(dep)) {
          reachable.add(dep);
          queue.push(dep);
        }
      }
    }

    // Compute in-degrees within subgraph
    const inDegree = new Map<string, number>();
    for (const id of reachable) inDegree.set(id, 0);
    for (const id of reachable) {
      for (const dep of this.dependents.get(id) ?? []) {
        if (reachable.has(dep)) inDegree.set(dep, (inDegree.get(dep) ?? 0) + 1);
      }
    }

    // Kahn's topological sort
    const order: string[] = [];
    const ready: string[] = [];
    for (const [id, deg] of inDegree) if (deg === 0) ready.push(id);
    while (ready.length > 0) {
      const curr = ready.shift()!;
      order.push(curr);
      for (const dep of this.dependents.get(curr) ?? []) {
        if (!reachable.has(dep)) continue;
        const nextDeg = (inDegree.get(dep) ?? 1) - 1;
        inDegree.set(dep, nextDeg);
        if (nextDeg === 0) ready.push(dep);
      }
    }
    return order;
  }

  private extractRefs(raw: string): Set<string> {
    if (!raw.startsWith('=')) return new Set();
    const matches = raw.match(/[A-Z]+[0-9]+/g) || [];
    return new Set(matches);
  }

  private evaluateFormula(raw: string): number {
    if (!raw.startsWith('=')) return Number(raw) || 0;
    // Simple sum/addition evaluator for tokens like =A1+B1+10
    return raw
      .slice(1)
      .split('+')
      .reduce((sum, token) => {
        const t = token.trim();
        return sum + (/^[A-Z]+[0-9]+$/.test(t) ? this.getValue(t) : Number(t) || 0);
      }, 0);
  }
}
