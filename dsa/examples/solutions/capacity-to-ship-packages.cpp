#include <vector>
#include <algorithm>
#include <numeric>
using namespace std;

class Solution {
   public:
    int shipWithinDays(vector<int>& weights, int days) {
        int lo = *max_element(weights.begin(), weights.end());
        int hi = accumulate(weights.begin(), weights.end(), 0);
        auto canShip = [&](int cap) {
            int d = 1, load = 0;
            for (int w : weights) {
                if (load + w > cap) {
                    if (++d > days)
                        return false;
                    load = w;
                } else
                    load += w;
            }
            return true;
        };
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (canShip(mid))
                hi = mid;
            else
                lo = mid + 1;
        }
        return lo;
    }
};
