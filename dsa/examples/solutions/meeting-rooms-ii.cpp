#include <vector>
#include <map>
#include <algorithm>
using namespace std;

class Solution {
   public:
    int minMeetingRooms(vector<vector<int>>& intervals) {
        map<int, int> diff;
        for (const auto& iv : intervals) {
            diff[iv[0]]++;
            diff[iv[1]]--;
        }
        int active = 0, peak = 0;
        for (auto& [t, d] : diff) {
            active += d;
            peak = max(peak, active);
        }
        return peak;
    }
};
