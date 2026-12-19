#include <map>
#include <algorithm>
using namespace std;

class MyCalendarThree {
    map<int, int> diff;

   public:
    int book(int startTime, int endTime) {
        diff[startTime]++;
        diff[endTime]--;
        int active = 0, peak = 0;
        for (auto& [t, d] : diff) {
            active += d;
            peak = max(peak, active);
        }
        return peak;
    }
};
