#include <vector>
#include <unordered_map>
using namespace std;

class Solution {
    int atMost(const vector<int>& nums, int k) {
        if (k < 0)
            return 0;
        unordered_map<int, int> freq;
        int left = 0, total = 0;
        for (int right = 0; right < (int)nums.size(); ++right) {
            if (++freq[nums[right]] == 1)
                k--;
            while (k < 0) {
                if (--freq[nums[left]] == 0)
                    k++;
                left++;
            }
            total += right - left + 1;
        }
        return total;
    }

   public:
    int subarraysWithKDistinct(vector<int>& nums, int k) {
        return atMost(nums, k) - atMost(nums, k - 1);
    }
};
