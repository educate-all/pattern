// Reusable Variable-Size Sliding Window Template (C++ STL)
int slidingWindow(const string& s, int k) {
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
