import java.util.*;

public class Codec {
    public String serialize(TreeNode root) {
        StringBuilder out = new StringBuilder();
        Queue<TreeNode> q = new LinkedList<>();
        if (root == null)
            return "#,";
        q.offer(root);
        while (!q.isEmpty()) {
            TreeNode node = q.poll();
            if (node == null) {
                out.append("#,");
                continue;
            }
            out.append(node.val).append(',');
            q.offer(node.left);
            q.offer(node.right);
        }
        return out.toString();
    }
    public TreeNode deserialize(String data) {
        String[] values = data.split(",");
        if (values.length == 0 || values[0].equals("#"))
            return null;
        TreeNode root = new TreeNode(Integer.parseInt(values[0]));
        Queue<TreeNode> q = new ArrayDeque<>();
        q.offer(root);
        int i = 1;
        while (!q.isEmpty() && i < values.length) {
            TreeNode node = q.poll();
            if (!values[i].equals("#")) {
                node.left = new TreeNode(Integer.parseInt(values[i]));
                q.offer(node.left);
            }
            i++;
            if (i < values.length && !values[i].equals("#")) {
                node.right = new TreeNode(Integer.parseInt(values[i]));
                q.offer(node.right);
            }
            i++;
        }
        return root;
    }
}
