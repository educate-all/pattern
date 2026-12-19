// Reusable Line Sweep Concurrency Template (C++ STL)
int maxConcurrency(const vector<vector<int>>& intervals) {
    map<int, int> diff;
    for (const auto& iv : intervals) {
        diff[iv[0]]++;
        diff[iv[1]]--;
    }
    int active = 0, peak = 0;
    for (auto& [t, delta] : diff) {
        active += delta;
        peak = max(peak, active);
    }
    return peak;
}
