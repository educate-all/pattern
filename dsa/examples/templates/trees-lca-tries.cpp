// Reusable Compact Trie Node (C++ STL)
struct TrieNode {
    TrieNode* child[26] = {nullptr};
    string word;
};
void insertTrie(TrieNode* root, const string& w) {
    TrieNode* cur = root;
    for (char c : w) {
        if (!cur->child[c - 'a'])
            cur->child[c - 'a'] = new TrieNode();
        cur = cur->child[c - 'a'];
    }
    cur->word = w;
}
