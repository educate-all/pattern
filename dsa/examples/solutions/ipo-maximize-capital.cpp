#include <vector>
#include <queue>
#include <algorithm>
using namespace std;

class Solution {
   public:
    int findMaximizedCapital(int k, int w, vector<int>& profits, vector<int>& capital) {
        int n = profits.size();
        vector<pair<int, int>> proj(n);
        for (int i = 0; i < n; ++i)
            proj[i] = {capital[i], profits[i]};
        sort(proj.begin(), proj.end());

        priority_queue<int> maxProfit;
        int idx = 0;
        while (k--) {
            while (idx < n && proj[idx].first <= w) {
                maxProfit.push(proj[idx++].second);
            }
            if (maxProfit.empty())
                break;
            w += maxProfit.top();
            maxProfit.pop();
        }
        return w;
    }
};
