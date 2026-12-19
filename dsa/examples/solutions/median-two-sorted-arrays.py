from typing import List


class Solution:
    def findMedianSortedArrays(self, A: List[int], B: List[int]) -> float:
        if len(A) > len(B):
            A, B = B, A
        m, n = len(A), len(B)
        lo, hi, half = 0, m, (m + n + 1) // 2
        while lo <= hi:
            i = (lo + hi) // 2
            j = half - i
            Al = A[i - 1] if i > 0 else float('-inf')
            Ar = A[i] if i < m else float('inf')
            Bl = B[j - 1] if j > 0 else float('-inf')
            Br = B[j] if j < n else float('inf')
            if Al <= Br and Bl <= Ar:
                if (m + n) % 2 == 1:
                    return float(max(Al, Bl))
                return (max(Al, Bl) + min(Ar, Br)) / 2.0
            elif Al > Br:
                hi = i - 1
            else:
                lo = i + 1
        return 0.0
