#include <vector>
#include <algorithm>
using namespace std;

struct Interval {
    int start, end;
    Interval(int s, int e) : start(s), end(e) {
    }
};

class Solution {
   public:
    vector<Interval> employeeFreeTime(vector<vector<Interval>> schedule) {
        vector<Interval> all;
        for (const auto& emp : schedule)
            all.insert(all.end(), emp.begin(), emp.end());
        sort(all.begin(), all.end(),
             [](const Interval& a, const Interval& b) { return a.start < b.start; });

        vector<Interval> freeTime;
        int maxEnd = all[0].end;
        for (int i = 1; i < (int)all.size(); ++i) {
            if (all[i].start > maxEnd)
                freeTime.emplace_back(maxEnd, all[i].start);
            maxEnd = max(maxEnd, all[i].end);
        }
        return freeTime;
    }
};
