import java.util.*;

class Solution {
    public int maximalRectangle(char[][] matrix) {
        if (matrix.length == 0)
            return 0;
        int cols = matrix[0].length, best = 0;
        int[] heights = new int[cols + 1];
        for (char[] row : matrix) {
            for (int c = 0; c < cols; c++)
                heights[c] = row[c] == '1' ? heights[c] + 1 : 0;
            Deque<Integer> stack = new ArrayDeque<>();
            for (int i = 0; i <= cols; i++) {
                int h = i == cols ? 0 : heights[i];
                while (!stack.isEmpty() && heights[stack.peek()] > h) {
                    int height = heights[stack.pop()], left = stack.isEmpty() ? -1 : stack.peek();
                    best = Math.max(best, height * (i - left - 1));
                }
                stack.push(i);
            }
        }
        return best;
    }
}
