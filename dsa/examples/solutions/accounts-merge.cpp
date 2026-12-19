#include <vector>
#include <string>
#include <unordered_map>
#include <algorithm>
#include <numeric>
using namespace std;

class Solution {
    struct DSU {
        vector<int> p;
        DSU(int n) : p(n) {
            iota(p.begin(), p.end(), 0);
        }
        int find(int x) {
            return p[x] == x ? x : p[x] = find(p[x]);
        }
        void unite(int a, int b) {
            p[find(a)] = find(b);
        }
    };

   public:
    vector<vector<string>> accountsMerge(vector<vector<string>>& accounts) {
        int n = accounts.size();
        DSU dsu(n);
        unordered_map<string, int> emailToIdx;
        for (int i = 0; i < n; ++i) {
            for (int j = 1; j < (int)accounts[i].size(); ++j) {
                const string& e = accounts[i][j];
                if (emailToIdx.count(e))
                    dsu.unite(i, emailToIdx[e]);
                else
                    emailToIdx[e] = i;
            }
        }
        unordered_map<int, vector<string>> groups;
        for (auto& [e, idx] : emailToIdx)
            groups[dsu.find(idx)].push_back(e);

        vector<vector<string>> res;
        for (auto& [root, emails] : groups) {
            sort(emails.begin(), emails.end());
            vector<string> acc = {accounts[root][0]};
            acc.insert(acc.end(), emails.begin(), emails.end());
            res.push_back(move(acc));
        }
        return res;
    }
};
