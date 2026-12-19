#include <string>
#include <queue>
using namespace std;

class Solution {
   public:
    string reorganizeString(string s) {
        int freq[26] = {0};
        for (char c : s)
            freq[c - 'a']++;
        priority_queue<pair<int, char>> pq;
        for (int i = 0; i < 26; ++i)
            if (freq[i] > 0)
                pq.push({freq[i], char('a' + i)});

        string res;
        pair<int, char> prev = {0, '#'};
        while (!pq.empty()) {
            auto cur = pq.top();
            pq.pop();
            res.push_back(cur.second);
            cur.first--;
            if (prev.first > 0)
                pq.push(prev);
            prev = cur;
        }
        return res.size() == s.size() ? res : "";
    }
};
