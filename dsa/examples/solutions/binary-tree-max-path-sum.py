class Solution:
    def maxPathSum(self, root) -> int:
        best = float('-inf')

        def gain(node) -> int:
            nonlocal best
            if not node:
                return 0
            l = max(0, gain(node.left))
            r = max(0, gain(node.right))
            best = max(best, node.val + l + r)
            return node.val + max(l, r)

        gain(root)
        return int(best)
