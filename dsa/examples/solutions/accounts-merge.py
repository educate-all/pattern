from collections import defaultdict
from typing import List


class Solution:
    def accountsMerge(self, accounts: List[List[str]]) -> List[List[str]]:
        parent = list(range(len(accounts)))

        def find(x: int) -> int:
            while parent[x] != x:
                parent[x] = parent[parent[x]]
                x = parent[x]
            return x

        email_to_idx = {}
        for i, acc in enumerate(accounts):
            for e in acc[1:]:
                if e in email_to_idx:
                    parent[find(i)] = find(email_to_idx[e])
                else:
                    email_to_idx[e] = i

        groups = defaultdict(list)
        for e, idx in email_to_idx.items():
            groups[find(idx)].append(e)
        return [[accounts[r][0]] + sorted(es) for r, es in groups.items()]
