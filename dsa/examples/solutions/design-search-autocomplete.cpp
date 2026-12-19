#include <string>
#include <vector>
#include <unordered_map>
#include <algorithm>
using namespace std;

class AutocompleteSystem {
    struct Node {
        unordered_map<char, Node*> child;
        unordered_map<string, int> counts;
    };
    Node* root = new Node();
    Node* cur = root;
    string prefix;

    void addSentence(const string& s, int times) {
        Node* node = root;
        for (char c : s) {
            if (!node->child[c])
                node->child[c] = new Node();
            node = node->child[c];
            node->counts[s] += times;
        }
    }

   public:
    AutocompleteSystem(vector<string>& sentences, vector<int>& times) {
        for (int i = 0; i < (int)sentences.size(); ++i)
            addSentence(sentences[i], times[i]);
    }
    vector<string> input(char c) {
        if (c == '#') {
            addSentence(prefix, 1);
            prefix.clear();
            cur = root;
            return {};
        }
        prefix.push_back(c);
        if (!cur || !cur->child.count(c)) {
            cur = nullptr;
            return {};
        }
        cur = cur->child[c];
        vector<pair<int, string>> cands;
        for (auto& [s, cnt] : cur->counts)
            cands.push_back({-cnt, s});
        sort(cands.begin(), cands.end());
        vector<string> res;
        for (int i = 0; i < min(3, (int)cands.size()); ++i)
            res.push_back(cands[i].second);
        return res;
    }
};
