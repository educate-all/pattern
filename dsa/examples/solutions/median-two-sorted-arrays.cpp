#include <vector>
#include <climits>
#include <algorithm>
using namespace std;

class Solution {
   public:
    double findMedianSortedArrays(vector<int>& A, vector<int>& B) {
        if (A.size() > B.size())
            return findMedianSortedArrays(B, A);
        int m = A.size(), n = B.size(), lo = 0, hi = m, half = (m + n + 1) / 2;
        while (lo <= hi) {
            int i = lo + (hi - lo) / 2, j = half - i;
            int Al = i > 0 ? A[i - 1] : INT_MIN, Ar = i < m ? A[i] : INT_MAX;
            int Bl = j > 0 ? B[j - 1] : INT_MIN, Br = j < n ? B[j] : INT_MAX;
            if (Al <= Br && Bl <= Ar) {
                if ((m + n) % 2 == 1)
                    return max(Al, Bl);
                return (max(Al, Bl) + min(Ar, Br)) / 2.0;
            } else if (Al > Br)
                hi = i - 1;
            else
                lo = i + 1;
        }
        return 0.0;
    }
};
