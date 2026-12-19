#include <string>
#include <sstream>
using namespace std;

struct TreeNode {
    int val;
    TreeNode *left, *right;
    TreeNode(int x) : val(x), left(nullptr), right(nullptr) {
    }
};

class Codec {
    void ser(TreeNode* root, ostringstream& out) {
        if (!root) {
            out << "# ";
            return;
        }
        out << root->val << ' ';
        ser(root->left, out);
        ser(root->right, out);
    }
    TreeNode* deser(istringstream& in) {
        string tok;
        in >> tok;
        if (tok == "#")
            return nullptr;
        TreeNode* node = new TreeNode(stoi(tok));
        node->left = deser(in);
        node->right = deser(in);
        return node;
    }

   public:
    string serialize(TreeNode* root) {
        ostringstream out;
        ser(root, out);
        return out.str();
    }
    TreeNode* deserialize(string data) {
        istringstream in(data);
        return deser(in);
    }
};
