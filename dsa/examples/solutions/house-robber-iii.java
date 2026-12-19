class Solution {
    public int rob(TreeNode root) {
        int[] result = dfs(root);
        return Math.max(result[0], result[1]);
    }
    // returns {best when this node is skipped, best when it is robbed}
    private int[] dfs(TreeNode node) {
        if (node == null)
            return new int[] {0, 0};
        int[] l = dfs(node.left), r = dfs(node.right);
        return new int[] {Math.max(l[0], l[1]) + Math.max(r[0], r[1]), node.val + l[0] + r[0]};
    }
}
