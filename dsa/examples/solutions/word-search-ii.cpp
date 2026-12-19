#include <vector>
#include <string>
using namespace std;

class Solution {
    struct Node {
        Node* child[26] = {nullptr};
        string word;
    };
    void dfs(vector<vector<char>>& b, int r, int c, Node* node, vector<string>& res) {
        char ch = b[r][c];
        if (ch == '#' || !node->child[ch - 'a'])
            return;
        Node* nxt = node->child[ch - 'a'];
        if (!nxt->word.empty()) {
            res.push_back(nxt->word);
            nxt->word.clear();
        }
        b[r][c] = '#';
        int m = b.size(), n = b[0].size();
        if (r > 0)
            dfs(b, r - 1, c, nxt, res);
        if (r + 1 < m)
            dfs(b, r + 1, c, nxt, res);
        if (c > 0)
            dfs(b, r, c - 1, nxt, res);
        if (c + 1 < n)
            dfs(b, r, c + 1, nxt, res);
        b[r][c] = ch;
    }

   public:
    vector<string> findWords(vector<vector<char>>& board, vector<string>& words) {
        Node* root = new Node();
        for (const string& w : words) {
            Node* cur = root;
            for (char c : w) {
                if (!cur->child[c - 'a'])
                    cur->child[c - 'a'] = new Node();
                cur = cur->child[c - 'a'];
            }
            cur->word = w;
        }
        vector<string> res;
        for (int r = 0; r < (int)board.size(); ++r)
            for (int c = 0; c < (int)board[0].size(); ++c)
                dfs(board, r, c, root, res);
        return res;
    }
};
