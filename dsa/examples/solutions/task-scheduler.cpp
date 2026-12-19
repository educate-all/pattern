#include <vector>
#include <algorithm>
using namespace std;

class Solution {
   public:
    int leastInterval(vector<char>& tasks, int n) {
        int freq[26] = {0}, maxF = 0, maxCnt = 0;
        for (char c : tasks)
            maxF = max(maxF, ++freq[c - 'A']);
        for (int f : freq)
            if (f == maxF)
                maxCnt++;
        int minIntervals = (maxF - 1) * (n + 1) + maxCnt;
        return max((int)tasks.size(), minIntervals);
    }
};
