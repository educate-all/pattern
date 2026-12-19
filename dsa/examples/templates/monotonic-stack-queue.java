Deque<Integer> stack = new ArrayDeque<>();
int best = 0;
for (int i = 0; i <= heights.length; i++) {
    int current = i == heights.length ? 0 : heights[i];
    while (!stack.isEmpty() && heights[stack.peek()] > current) {
        int height = heights[stack.pop()];
        int left = stack.isEmpty() ? -1 : stack.peek();
        best = Math.max(best, height * (i - left - 1));
    }
    stack.push(i);
}
