from typing import List


class Solution:
    def maximalRectangle(self, matrix: List[List[str]]) -> int:
        if not matrix:
            return 0
        cols = len(matrix[0])
        h = [0] * cols
        best = 0

        for row in matrix:
            for c in range(cols):
                h[c] = h[c] + 1 if row[c] == '1' else 0
            stack = []
            for i in range(cols + 1):
                cur = 0 if i == cols else h[i]
                while stack and h[stack[-1]] > cur:
                    height = h[stack.pop()]
                    width = i if not stack else (i - stack[-1] - 1)
                    best = max(best, height * width)
                stack.append(i)
        return best
