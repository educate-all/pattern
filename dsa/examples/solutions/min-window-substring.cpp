#include <string>
#include <climits>
using namespace std;

class Solution {
   public:
    string minWindow(string s, string t) {
        if (s.size() < t.size())
            return "";
        int need[128] = {0};
        for (char c : t)
            need[c]++;
        int missing = t.size(), left = 0, bestStart = 0, bestLen = INT_MAX;

        for (int right = 0; right < (int)s.size(); ++right) {
            if (need[s[right]] > 0)
                missing--;
            need[s[right]]--;
            while (missing == 0) {
                if (right - left + 1 < bestLen) {
                    bestLen = right - left + 1;
                    bestStart = left;
                }
                if (++need[s[left]] > 0)
                    missing++;
                left++;
            }
        }
        return bestLen == INT_MAX ? "" : s.substr(bestStart, bestLen);
    }
};
