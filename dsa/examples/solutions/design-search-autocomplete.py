from collections import defaultdict
from typing import List


class TrieNode:
    def __init__(self):
        self.child = {}
        self.counts = defaultdict(int)


class AutocompleteSystem:
    def __init__(self, sentences: List[str], times: List[int]):
        self.root = TrieNode()
        self.cur = self.root
        self.prefix = []
        for s, t in zip(sentences, times):
            self._add(s, t)

    def _add(self, s: str, times: int) -> None:
        node = self.root
        for ch in s:
            if ch not in node.child:
                node.child[ch] = TrieNode()
            node = node.child[ch]
            node.counts[s] += times

    def input(self, c: str) -> List[str]:
        if c == '#':
            self._add("".join(self.prefix), 1)
            self.prefix = []
            self.cur = self.root
            return []
        self.prefix.append(c)
        if not self.cur or c not in self.cur.child:
            self.cur = None
            return []
        self.cur = self.cur.child[c]
        top3 = sorted(self.cur.counts.items(), key=lambda x: (-x[1], x[0]))[:3]
        return [s for s, _ in top3]
