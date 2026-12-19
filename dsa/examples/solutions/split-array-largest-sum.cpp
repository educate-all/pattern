#include <vector>
#include <algorithm>
#include <numeric>
using namespace std;

class Solution {
   public:
    int splitArray(vector<int>& nums, int k) {
        long long lo = *max_element(nums.begin(), nums.end());
        long long hi = accumulate(nums.begin(), nums.end(), 0LL);
        auto feasible = [&](long long cap) {
            int parts = 1;
            long long cur = 0;
            for (int x : nums) {
                if (cur + x > cap) {
                    if (++parts > k)
                        return false;
                    cur = x;
                } else
                    cur += x;
            }
            return true;
        };
        while (lo < hi) {
            long long mid = lo + (hi - lo) / 2;
            if (feasible(mid))
                hi = mid;
            else
                lo = mid + 1;
        }
        return (int)lo;
    }
};
