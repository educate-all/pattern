#include <algorithm>
#include <utility>
using namespace std;

struct TreeNode {
    int val;
    TreeNode *left, *right;
    TreeNode(int x) : val(x), left(nullptr), right(nullptr) {
    }
};

class Solution {
    pair<int, int> dfs(TreeNode* node) {
        if (!node)
            return {0, 0};
        auto [lRob, lSkip] = dfs(node->left);
        auto [rRob, rSkip] = dfs(node->right);
        int robThis = node->val + lSkip + rSkip;
        int skipThis = max(lRob, lSkip) + max(rRob, rSkip);
        return {robThis, skipThis};
    }

   public:
    int rob(TreeNode* root) {
        auto [r, s] = dfs(root);
        return max(r, s);
    }
};
