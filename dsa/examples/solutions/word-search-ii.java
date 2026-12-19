import java.util.*;

class Solution {
    private static class Trie {
        Trie[] next = new Trie[26];
        String word;
    }
    private final List<String> result = new ArrayList<>();
    public List<String> findWords(char[][] board, String[] words) {
        Trie root = new Trie();
        for (String word : words) {
            Trie node = root;
            for (char c : word.toCharArray()) {
                int x = c - 'a';
                if (node.next[x] == null)
                    node.next[x] = new Trie();
                node = node.next[x];
            }
            node.word = word;
        }
        for (int r = 0; r < board.length; r++)
            for (int c = 0; c < board[0].length; c++)
                dfs(board, r, c, root);
        return result;
    }
    private void dfs(char[][] b, int r, int c, Trie node) {
        char ch = b[r][c];
        if (ch == '#' || node.next[ch - 'a'] == null)
            return;
        node = node.next[ch - 'a'];
        if (node.word != null) {
            result.add(node.word);
            node.word = null;
        }
        b[r][c] = '#';
        if (r > 0)
            dfs(b, r - 1, c, node);
        if (c > 0)
            dfs(b, r, c - 1, node);
        if (r + 1 < b.length)
            dfs(b, r + 1, c, node);
        if (c + 1 < b[0].length)
            dfs(b, r, c + 1, node);
        b[r][c] = ch;
    }
}
