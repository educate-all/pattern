#include <vector>
#include <queue>
#include <tuple>
using namespace std;

class Solution {
   public:
    int shortestPath(vector<vector<int>>& grid, int k) {
        int m = grid.size(), n = grid[0].size();
        if (k >= m + n - 2)
            return m + n - 2;
        vector<vector<int>> bestK(m, vector<int>(n, -1));
        queue<tuple<int, int, int, int>> q;
        q.push({0, 0, k, 0});
        bestK[0][0] = k;
        int dirs[4][2] = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};
        while (!q.empty()) {
            auto [r, c, rem, steps] = q.front();
            q.pop();
            if (r == m - 1 && c == n - 1)
                return steps;
            for (auto& d : dirs) {
                int nr = r + d[0], nc = c + d[1];
                if (nr < 0 || nr >= m || nc < 0 || nc >= n)
                    continue;
                int nk = rem - grid[nr][nc];
                if (nk >= 0 && nk > bestK[nr][nc]) {
                    bestK[nr][nc] = nk;
                    q.push({nr, nc, nk, steps + 1});
                }
            }
        }
        return -1;
    }
};
