#include <vector>
#include <algorithm>
using namespace std;

class Solution {
   public:
    int smallestDistancePair(vector<int>& nums, int k) {
        sort(nums.begin(), nums.end());
        int n = nums.size(), lo = 0, hi = nums.back() - nums[0];

        auto countPairs = [&](int maxDist) {
            int cnt = 0, l = 0;
            for (int r = 0; r < n; ++r) {
                while (nums[r] - nums[l] > maxDist)
                    l++;
                cnt += r - l;
            }
            return cnt;
        };

        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (countPairs(mid) >= k)
                hi = mid;
            else
                lo = mid + 1;
        }
        return lo;
    }
};
