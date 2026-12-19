#include <vector>
#include <string>
#include <unordered_map>
#include <unordered_set>
#include <queue>
using namespace std;

class Solution {
   public:
    string alienOrder(vector<string>& words) {
        unordered_map<char, unordered_set<char>> adj;
        unordered_map<char, int> indeg;
        for (const string& w : words)
            for (char c : w)
                indeg[c] = 0;

        for (int i = 0; i + 1 < (int)words.size(); ++i) {
            const string &w1 = words[i], &w2 = words[i + 1];
            int len = min(w1.size(), w2.size());
            if (w1.size() > w2.size() && w1.compare(0, len, w2, 0, len) == 0)
                return "";
            for (int j = 0; j < len; ++j) {
                if (w1[j] != w2[j]) {
                    if (adj[w1[j]].insert(w2[j]).second)
                        indeg[w2[j]]++;
                    break;
                }
            }
        }
        queue<char> q;
        for (auto& [c, d] : indeg)
            if (d == 0)
                q.push(c);
        string res;
        while (!q.empty()) {
            char u = q.front();
            q.pop();
            res.push_back(u);
            for (char v : adj[u])
                if (--indeg[v] == 0)
                    q.push(v);
        }
        return res.size() == indeg.size() ? res : "";
    }
};
