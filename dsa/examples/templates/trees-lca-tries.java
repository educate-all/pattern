class TrieNode {
    TrieNode[] children = new TrieNode[26];
    boolean terminal;
}
void insert(TrieNode root, String word) {
    TrieNode node = root;
    for (char c : word.toCharArray()) {
        int index = c - 'a';
        if (node.children[index] == null)
            node.children[index] = new TrieNode();
        node = node.children[index];
    }
    node.terminal = true;
}
