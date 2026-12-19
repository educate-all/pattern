#include <string>
#include <unordered_map>
#include <algorithm>
using namespace std;

class Solution {
   public:
    int lengthOfLongestSubstringKDistinct(string s, int k) {
        if (k == 0)
            return 0;
        unordered_map<char, int> freq;
        int left = 0, best = 0;

        for (int right = 0; right < (int)s.size(); ++right) {
            freq[s[right]]++;
            while ((int)freq.size() > k) {
                if (--freq[s[left]] == 0)
                    freq.erase(s[left]);
                left++;
            }
            best = max(best, right - left + 1);
        }
        return best;
    }
};
