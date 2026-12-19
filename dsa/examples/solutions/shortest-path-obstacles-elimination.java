import java.util.*;

class Solution {
    public int shortestPath(int[][] grid, int k) {
        int m = grid.length, n = grid[0].length;
        if (k >= m + n - 2)
            return m + n - 2;
        int[][] best = new int[m][n];
        for (int[] row : best)
            Arrays.fill(row, -1);
        Queue<int[]> q = new ArrayDeque<>();
        q.offer(new int[] {0, 0, k});
        best[0][0] = k;
        int[][] dirs = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};
        int steps = 0;
        while (!q.isEmpty()) {
            for (int size = q.size(); size > 0; size--) {
                int[] cur = q.poll();
                int r = cur[0], c = cur[1], left = cur[2];
                if (r == m - 1 && c == n - 1)
                    return steps;
                for (int[] d : dirs) {
                    int nr = r + d[0], nc = c + d[1];
                    if (nr < 0 || nr >= m || nc < 0 || nc >= n)
                        continue;
                    int nk = left - grid[nr][nc];
                    if (nk >= 0 && nk > best[nr][nc]) {
                        best[nr][nc] = nk;
                        q.offer(new int[] {nr, nc, nk});
                    }
                }
            }
            steps++;
        }
        return -1;
    }
}
