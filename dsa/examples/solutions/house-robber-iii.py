class Solution:
    def rob(self, root) -> int:
        def dfs(node):
            if not node:
                return (0, 0)
            l_rob, l_skip = dfs(node.left)
            r_rob, r_skip = dfs(node.right)
            return (node.val + l_skip + r_skip, max(l_rob, l_skip) + max(r_rob, r_skip))

        return max(dfs(root))
