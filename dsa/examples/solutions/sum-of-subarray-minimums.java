import java.util.*;

class Solution {
    public int sumSubarrayMins(int[] arr) {
        final int mod = 1_000_000_007;
        Deque<Integer> stack = new ArrayDeque<>();
        long sum = 0;
        for (int i = 0; i <= arr.length; i++) {
            while (!stack.isEmpty() && (i == arr.length || arr[stack.peek()] >= arr[i])) {
                int mid = stack.pop(), left = stack.isEmpty() ? -1 : stack.peek();
                sum = (sum + (long) arr[mid] * (mid - left) * (i - mid)) % mod;
            }
            stack.push(i);
        }
        return (int) sum;
    }
}
