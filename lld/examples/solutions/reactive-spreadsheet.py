from dataclasses import dataclass
from threading import RLock
import re


@dataclass
class Cell:
    raw: str = ""
    value: float = 0


class Spreadsheet:
    def __init__(self):
        self.cells, self.dependents, self.undo_stack, self.redo_stack, self.lock = (
            {},
            {},
            [],
            [],
            RLock(),
        )

    def _refs(self, raw):
        return set(re.findall(r"[A-Z]+[0-9]+", raw))

    def _reaches(self, start, target, seen):
        if start == target:
            return True
        if start in seen:
            return False
        seen.add(start)
        return any(self._reaches(x, target, seen) for x in self.dependents.get(start, set()))

    def _apply(self, cell_id, raw):
        refs = self._refs(raw)
        if any(ref == cell_id or self._reaches(cell_id, ref, set()) for ref in refs):
            raise ValueError("formula cycle")
        for children in self.dependents.values():
            children.discard(cell_id)
        self.cells.setdefault(cell_id, Cell()).raw = raw
        for ref in refs:
            self.dependents.setdefault(ref, set()).add(cell_id)
        self._recompute(cell_id, set())

    def _recompute(self, cell_id, seen):
        if cell_id in seen:
            return
        seen.add(cell_id)
        cell = self.cells.setdefault(cell_id, Cell())
        if cell.raw.startswith("="):
            ref = cell.raw[1:].strip()
            cell.value = self.cells.get(ref, Cell()).value
        else:
            try:
                cell.value = float(cell.raw)
            except ValueError:
                cell.value = 0
        for child in self.dependents.get(cell_id, set()):
            self._recompute(child, seen)

    def set_cell(self, cell_id, raw):
        with self.lock:
            old = self.cells.get(cell_id, Cell()).raw
            self._apply(cell_id, raw)
            self.undo_stack.append((cell_id, old))
            self.redo_stack.clear()

    def undo(self):
        with self.lock:
            if self.undo_stack:
                cell_id, old = self.undo_stack.pop()
                current = self.cells[cell_id].raw
                self._apply(cell_id, old)
                self.redo_stack.append((cell_id, current))

    def redo(self):
        with self.lock:
            if self.redo_stack:
                cell_id, raw = self.redo_stack.pop()
                old = self.cells[cell_id].raw
                self._apply(cell_id, raw)
                self.undo_stack.append((cell_id, old))

    def get_value(self, cell_id):
        with self.lock:
            return self.cells.get(cell_id, Cell()).value
