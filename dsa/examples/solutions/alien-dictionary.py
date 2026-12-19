from collections import defaultdict, deque
from typing import List


class Solution:
    def alienOrder(self, words: List[str]) -> str:
        adj = defaultdict(set)
        indeg = {c: 0 for w in words for c in w}
        for w1, w2 in zip(words, words[1:]):
            m = min(len(w1), len(w2))
            if len(w1) > len(w2) and w1[:m] == w2[:m]:
                return ""
            for c1, c2 in zip(w1, w2):
                if c1 != c2:
                    if c2 not in adj[c1]:
                        adj[c1].add(c2)
                        indeg[c2] += 1
                    break
        q = deque([c for c, d in indeg.items() if d == 0])
        res = []
        while q:
            u = q.popleft()
            res.append(u)
            for v in adj[u]:
                indeg[v] -= 1
                if indeg[v] == 0:
                    q.append(v)
        return "".join(res) if len(res) == len(indeg) else ""
