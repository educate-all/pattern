#include <string>
using namespace std;

class Solution {
   public:
    string longestPalindrome(string s) {
        int n = s.size(), start = 0, best = 1;
        auto expand = [&](int l, int r) {
            while (l >= 0 && r < n && s[l] == s[r]) {
                l--;
                r++;
            }
            if (r - l - 1 > best) {
                best = r - l - 1;
                start = l + 1;
            }
        };
        for (int i = 0; i < n; ++i) {
            expand(i, i);
            expand(i, i + 1);
        }
        return s.substr(start, best);
    }
};
