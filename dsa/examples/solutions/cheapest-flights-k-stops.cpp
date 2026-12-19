#include <vector>
#include <climits>
#include <algorithm>
using namespace std;

class Solution {
   public:
    int findCheapestPrice(int n, vector<vector<int>>& flights, int src, int dst, int k) {
        vector<int> dist(n, INT_MAX);
        dist[src] = 0;
        for (int i = 0; i <= k; ++i) {
            vector<int> nextDist = dist;
            for (const auto& f : flights) {
                int u = f[0], v = f[1], w = f[2];
                if (dist[u] != INT_MAX && dist[u] + w < nextDist[v]) {
                    nextDist[v] = dist[u] + w;
                }
            }
            dist = move(nextDist);
        }
        return dist[dst] == INT_MAX ? -1 : dist[dst];
    }
};
