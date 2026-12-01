// Java 8+ reference implementations for the DSA practice problems.
// Types such as ListNode, TreeNode, and Interval are supplied by the judge,
// just as they are for the matching C++ snippets.
window.DSA_JAVA_SOLUTIONS = {
  "min-window-substring": `import java.util.*;

class Solution {
    public String minWindow(String s, String t) {
        if (s.length() < t.length()) return "";
        int[] need = new int[128];
        for (char c : t.toCharArray()) need[c]++;
        int missing = t.length(), left = 0, bestStart = 0, bestLen = Integer.MAX_VALUE;
        for (int right = 0; right < s.length(); right++) {
            if (need[s.charAt(right)]-- > 0) missing--;
            while (missing == 0) {
                if (right - left + 1 < bestLen) {
                    bestLen = right - left + 1;
                    bestStart = left;
                }
                if (++need[s.charAt(left++)] > 0) missing++;
            }
        }
        return bestLen == Integer.MAX_VALUE ? "" : s.substring(bestStart, bestStart + bestLen);
    }
}`,
  "longest-substring-k-distinct": `import java.util.*;

class Solution {
    public int lengthOfLongestSubstringKDistinct(String s, int k) {
        if (k == 0) return 0;
        Map<Character, Integer> freq = new HashMap<>();
        int left = 0, best = 0;
        for (int right = 0; right < s.length(); right++) {
            char c = s.charAt(right);
            freq.put(c, freq.getOrDefault(c, 0) + 1);
            while (freq.size() > k) {
                char drop = s.charAt(left++);
                int count = freq.get(drop) - 1;
                if (count == 0) freq.remove(drop); else freq.put(drop, count);
            }
            best = Math.max(best, right - left + 1);
        }
        return best;
    }
}`,
  "subarrays-k-different-integers": `import java.util.*;

class Solution {
    private int atMost(int[] nums, int k) {
        if (k < 0) return 0;
        Map<Integer, Integer> freq = new HashMap<>();
        int left = 0, total = 0;
        for (int right = 0; right < nums.length; right++) {
            if (freq.getOrDefault(nums[right], 0) == 0) k--;
            freq.put(nums[right], freq.getOrDefault(nums[right], 0) + 1);
            while (k < 0) {
                int x = nums[left++], count = freq.get(x) - 1;
                if (count == 0) { freq.remove(x); k++; } else freq.put(x, count);
            }
            total += right - left + 1;
        }
        return total;
    }
    public int subarraysWithKDistinct(int[] nums, int k) {
        return atMost(nums, k) - atMost(nums, k - 1);
    }
}`,
  "trapping-rain-water": `class Solution {
    public int trap(int[] height) {
        int l = 0, r = height.length - 1, leftMax = 0, rightMax = 0, water = 0;
        while (l < r) {
            if (height[l] <= height[r]) {
                leftMax = Math.max(leftMax, height[l]);
                water += leftMax - height[l++];
            } else {
                rightMax = Math.max(rightMax, height[r]);
                water += rightMax - height[r--];
            }
        }
        return water;
    }
}`,
  "longest-repeating-char-replacement": `class Solution {
    public int characterReplacement(String s, int k) {
        int[] count = new int[26];
        int left = 0, maxFreq = 0, best = 0;
        for (int right = 0; right < s.length(); right++) {
            maxFreq = Math.max(maxFreq, ++count[s.charAt(right) - 'A']);
            while (right - left + 1 - maxFreq > k) count[s.charAt(left++) - 'A']--;
            best = Math.max(best, right - left + 1);
        }
        return best;
    }
}`,
  "median-two-sorted-arrays": `class Solution {
    public double findMedianSortedArrays(int[] a, int[] b) {
        if (a.length > b.length) return findMedianSortedArrays(b, a);
        int m = a.length, n = b.length, lo = 0, hi = m, half = (m + n + 1) / 2;
        while (lo <= hi) {
            int i = lo + (hi - lo) / 2, j = half - i;
            int al = i == 0 ? Integer.MIN_VALUE : a[i - 1];
            int ar = i == m ? Integer.MAX_VALUE : a[i];
            int bl = j == 0 ? Integer.MIN_VALUE : b[j - 1];
            int br = j == n ? Integer.MAX_VALUE : b[j];
            if (al <= br && bl <= ar) {
                if (((m + n) & 1) == 1) return Math.max(al, bl);
                return ((long) Math.max(al, bl) + Math.min(ar, br)) / 2.0;
            }
            if (al > br) hi = i - 1; else lo = i + 1;
        }
        return 0.0;
    }
}`,
  "split-array-largest-sum": `class Solution {
    public int splitArray(int[] nums, int k) {
        long lo = 0, hi = 0;
        for (int x : nums) { lo = Math.max(lo, x); hi += x; }
        while (lo < hi) {
            long mid = lo + (hi - lo) / 2, sum = 0;
            int parts = 1;
            for (int x : nums) {
                if (sum + x > mid) { parts++; sum = x; } else sum += x;
            }
            if (parts <= k) hi = mid; else lo = mid + 1;
        }
        return (int) lo;
    }
}`,
  "capacity-to-ship-packages": `class Solution {
    public int shipWithinDays(int[] weights, int days) {
        int lo = 0, hi = 0;
        for (int w : weights) { lo = Math.max(lo, w); hi += w; }
        while (lo < hi) {
            int cap = lo + (hi - lo) / 2, usedDays = 1, load = 0;
            for (int w : weights) {
                if (load + w > cap) { usedDays++; load = w; } else load += w;
            }
            if (usedDays <= days) hi = cap; else lo = cap + 1;
        }
        return lo;
    }
}`,
  "search-rotated-sorted-array": `class Solution {
    public int search(int[] nums, int target) {
        int lo = 0, hi = nums.length - 1;
        while (lo <= hi) {
            int mid = lo + (hi - lo) / 2;
            if (nums[mid] == target) return mid;
            if (nums[lo] <= nums[mid]) {
                if (nums[lo] <= target && target < nums[mid]) hi = mid - 1; else lo = mid + 1;
            } else {
                if (nums[mid] < target && target <= nums[hi]) lo = mid + 1; else hi = mid - 1;
            }
        }
        return -1;
    }
}`,
  "kth-smallest-pair-distance": `import java.util.*;

class Solution {
    public int smallestDistancePair(int[] nums, int k) {
        Arrays.sort(nums);
        int lo = 0, hi = nums[nums.length - 1] - nums[0], n = nums.length;
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2, count = 0, left = 0;
            for (int right = 0; right < n; right++) {
                while (nums[right] - nums[left] > mid) left++;
                count += right - left;
            }
            if (count >= k) hi = mid; else lo = mid + 1;
        }
        return lo;
    }
}`,
  "largest-rectangle-histogram": `import java.util.*;

class Solution {
    public int largestRectangleArea(int[] heights) {
        Deque<Integer> stack = new ArrayDeque<>();
        int best = 0;
        for (int i = 0; i <= heights.length; i++) {
            int h = i == heights.length ? 0 : heights[i];
            while (!stack.isEmpty() && heights[stack.peek()] > h) {
                int height = heights[stack.pop()];
                int left = stack.isEmpty() ? -1 : stack.peek();
                best = Math.max(best, height * (i - left - 1));
            }
            stack.push(i);
        }
        return best;
    }
}`,
  "sliding-window-maximum": `import java.util.*;

class Solution {
    public int[] maxSlidingWindow(int[] nums, int k) {
        if (nums.length == 0) return new int[0];
        int[] result = new int[nums.length - k + 1];
        Deque<Integer> deque = new ArrayDeque<>();
        for (int i = 0; i < nums.length; i++) {
            while (!deque.isEmpty() && deque.peekFirst() <= i - k) deque.removeFirst();
            while (!deque.isEmpty() && nums[deque.peekLast()] <= nums[i]) deque.removeLast();
            deque.addLast(i);
            if (i >= k - 1) result[i - k + 1] = nums[deque.peekFirst()];
        }
        return result;
    }
}`,
  "sum-of-subarray-minimums": `import java.util.*;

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
}`,
  "maximal-rectangle": `import java.util.*;

class Solution {
    public int maximalRectangle(char[][] matrix) {
        if (matrix.length == 0) return 0;
        int cols = matrix[0].length, best = 0;
        int[] heights = new int[cols + 1];
        for (char[] row : matrix) {
            for (int c = 0; c < cols; c++) heights[c] = row[c] == '1' ? heights[c] + 1 : 0;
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
}`,
  "daily-temperatures": `import java.util.*;

class Solution {
    public int[] dailyTemperatures(int[] temperatures) {
        int[] answer = new int[temperatures.length];
        Deque<Integer> stack = new ArrayDeque<>();
        for (int i = 0; i < temperatures.length; i++) {
            while (!stack.isEmpty() && temperatures[i] > temperatures[stack.peek()]) {
                int prev = stack.pop(); answer[prev] = i - prev;
            }
            stack.push(i);
        }
        return answer;
    }
}`,
  "merge-k-sorted-lists": `import java.util.*;

class Solution {
    public ListNode mergeKLists(ListNode[] lists) {
        PriorityQueue<ListNode> pq = new PriorityQueue<>(Comparator.comparingInt(node -> node.val));
        for (ListNode node : lists) if (node != null) pq.offer(node);
        ListNode dummy = new ListNode(0), tail = dummy;
        while (!pq.isEmpty()) {
            tail.next = pq.poll(); tail = tail.next;
            if (tail.next != null) pq.offer(tail.next);
        }
        return dummy.next;
    }
}`,
  "find-median-data-stream": `import java.util.*;

class MedianFinder {
    private PriorityQueue<Integer> lower = new PriorityQueue<>(Collections.reverseOrder());
    private PriorityQueue<Integer> upper = new PriorityQueue<>();
    public void addNum(int num) {
        lower.offer(num);
        upper.offer(lower.poll());
        if (upper.size() > lower.size()) lower.offer(upper.poll());
    }
    public double findMedian() {
        return lower.size() > upper.size() ? lower.peek() : ((long) lower.peek() + upper.peek()) / 2.0;
    }
}`,
  "task-scheduler": `import java.util.*;

class Solution {
    public int leastInterval(char[] tasks, int n) {
        int[] freq = new int[26];
        for (char task : tasks) freq[task - 'A']++;
        Arrays.sort(freq);
        int max = freq[25], idle = (max - 1) * n;
        for (int i = 24; i >= 0 && idle > 0; i--) idle -= Math.min(max - 1, freq[i]);
        return tasks.length + Math.max(0, idle);
    }
}`,
  "ipo-maximize-capital": `import java.util.*;

class Solution {
    public int findMaximizedCapital(int k, int w, int[] profits, int[] capital) {
        int n = profits.length;
        int[][] projects = new int[n][2];
        for (int i = 0; i < n; i++) { projects[i][0] = capital[i]; projects[i][1] = profits[i]; }
        Arrays.sort(projects, Comparator.comparingInt(a -> a[0]));
        PriorityQueue<Integer> available = new PriorityQueue<>(Collections.reverseOrder());
        int index = 0;
        while (k-- > 0) {
            while (index < n && projects[index][0] <= w) available.offer(projects[index++][1]);
            if (available.isEmpty()) break;
            w += available.poll();
        }
        return w;
    }
}`,
  "reorganize-string": `import java.util.*;

class Solution {
    public String reorganizeString(String s) {
        int[] count = new int[26];
        for (char c : s.toCharArray()) count[c - 'a']++;
        PriorityQueue<int[]> pq = new PriorityQueue<>((a, b) -> b[1] - a[1]);
        for (int i = 0; i < 26; i++) if (count[i] > 0) pq.offer(new int[]{i, count[i]});
        StringBuilder out = new StringBuilder();
        while (pq.size() > 1) {
            int[] a = pq.poll(), b = pq.poll();
            out.append((char) ('a' + a[0])).append((char) ('a' + b[0]));
            if (--a[1] > 0) pq.offer(a);
            if (--b[1] > 0) pq.offer(b);
        }
        if (!pq.isEmpty()) {
            int[] last = pq.poll();
            if (last[1] > 1) return "";
            out.append((char) ('a' + last[0]));
        }
        return out.toString();
    }
}`,
  "course-schedule-ii": `import java.util.*;

class Solution {
    public int[] findOrder(int numCourses, int[][] prerequisites) {
        List<List<Integer>> graph = new ArrayList<>();
        int[] indegree = new int[numCourses];
        for (int i = 0; i < numCourses; i++) graph.add(new ArrayList<>());
        for (int[] p : prerequisites) { graph.get(p[1]).add(p[0]); indegree[p[0]]++; }
        Queue<Integer> q = new ArrayDeque<>();
        for (int i = 0; i < numCourses; i++) if (indegree[i] == 0) q.offer(i);
        int[] order = new int[numCourses]; int size = 0;
        while (!q.isEmpty()) {
            int u = q.poll(); order[size++] = u;
            for (int v : graph.get(u)) if (--indegree[v] == 0) q.offer(v);
        }
        return size == numCourses ? order : new int[0];
    }
}`,
  "alien-dictionary": `import java.util.*;

class Solution {
    public String alienOrder(String[] words) {
        Map<Character, Set<Character>> graph = new HashMap<>();
        Map<Character, Integer> indegree = new HashMap<>();
        for (String word : words) for (char c : word.toCharArray()) { graph.putIfAbsent(c, new HashSet<>()); indegree.putIfAbsent(c, 0); }
        for (int i = 0; i + 1 < words.length; i++) {
            String a = words[i], b = words[i + 1]; int len = Math.min(a.length(), b.length());
            if (a.length() > b.length() && a.startsWith(b)) return "";
            for (int j = 0; j < len; j++) if (a.charAt(j) != b.charAt(j)) {
                if (graph.get(a.charAt(j)).add(b.charAt(j))) indegree.put(b.charAt(j), indegree.get(b.charAt(j)) + 1);
                break;
            }
        }
        Queue<Character> q = new ArrayDeque<>();
        for (char c : indegree.keySet()) if (indegree.get(c) == 0) q.offer(c);
        StringBuilder order = new StringBuilder();
        while (!q.isEmpty()) { char u = q.poll(); order.append(u); for (char v : graph.get(u)) if (indegree.merge(v, -1, Integer::sum) == 0) q.offer(v); }
        return order.length() == indegree.size() ? order.toString() : "";
    }
}`,
  "word-ladder": `import java.util.*;

class Solution {
    public int ladderLength(String beginWord, String endWord, List<String> wordList) {
        Set<String> dict = new HashSet<>(wordList);
        if (!dict.contains(endWord)) return 0;
        Queue<String> q = new ArrayDeque<>(); q.offer(beginWord);
        Set<String> seen = new HashSet<>(); seen.add(beginWord);
        int steps = 1;
        while (!q.isEmpty()) {
            for (int size = q.size(); size > 0; size--) {
                String word = q.poll(); if (word.equals(endWord)) return steps;
                char[] chars = word.toCharArray();
                for (int i = 0; i < chars.length; i++) { char old = chars[i]; for (char c = 'a'; c <= 'z'; c++) { chars[i] = c; String next = new String(chars); if (dict.contains(next) && seen.add(next)) q.offer(next); } chars[i] = old; }
            }
            steps++;
        }
        return 0;
    }
}`,
  "shortest-path-obstacles-elimination": `import java.util.*;

class Solution {
    public int shortestPath(int[][] grid, int k) {
        int m = grid.length, n = grid[0].length;
        if (k >= m + n - 2) return m + n - 2;
        int[][] best = new int[m][n]; for (int[] row : best) Arrays.fill(row, -1);
        Queue<int[]> q = new ArrayDeque<>(); q.offer(new int[]{0, 0, k}); best[0][0] = k;
        int[][] dirs = {{1,0},{-1,0},{0,1},{0,-1}}; int steps = 0;
        while (!q.isEmpty()) {
            for (int size = q.size(); size > 0; size--) {
                int[] cur = q.poll(); int r = cur[0], c = cur[1], left = cur[2];
                if (r == m - 1 && c == n - 1) return steps;
                for (int[] d : dirs) { int nr = r + d[0], nc = c + d[1]; if (nr < 0 || nr >= m || nc < 0 || nc >= n) continue; int nk = left - grid[nr][nc]; if (nk >= 0 && nk > best[nr][nc]) { best[nr][nc] = nk; q.offer(new int[]{nr, nc, nk}); } }
            }
            steps++;
        }
        return -1;
    }
}`,
  "parallel-courses-iii": `import java.util.*;

class Solution {
    public int minimumTime(int n, int[][] relations, int[] time) {
        List<List<Integer>> graph = new ArrayList<>(); int[] indegree = new int[n]; int[] finish = new int[n];
        for (int i = 0; i < n; i++) graph.add(new ArrayList<>());
        for (int[] e : relations) { graph.get(e[0] - 1).add(e[1] - 1); indegree[e[1] - 1]++; }
        Queue<Integer> q = new ArrayDeque<>();
        for (int i = 0; i < n; i++) if (indegree[i] == 0) { q.offer(i); finish[i] = time[i]; }
        int answer = 0;
        while (!q.isEmpty()) { int u = q.poll(); answer = Math.max(answer, finish[u]); for (int v : graph.get(u)) { finish[v] = Math.max(finish[v], finish[u] + time[v]); if (--indegree[v] == 0) q.offer(v); } }
        return answer;
    }
}`,
  "network-delay-time": `import java.util.*;

class Solution {
    public int networkDelayTime(int[][] times, int n, int k) {
        List<int[]>[] graph = new List[n + 1]; for (int i = 1; i <= n; i++) graph[i] = new ArrayList<>();
        for (int[] e : times) graph[e[0]].add(new int[]{e[1], e[2]});
        int[] dist = new int[n + 1]; Arrays.fill(dist, Integer.MAX_VALUE); dist[k] = 0;
        PriorityQueue<int[]> pq = new PriorityQueue<>(Comparator.comparingInt(a -> a[1])); pq.offer(new int[]{k, 0});
        while (!pq.isEmpty()) { int[] cur = pq.poll(); int u = cur[0], d = cur[1]; if (d != dist[u]) continue; for (int[] e : graph[u]) if (d + e[1] < dist[e[0]]) { dist[e[0]] = d + e[1]; pq.offer(new int[]{e[0], dist[e[0]]}); } }
        int answer = 0; for (int i = 1; i <= n; i++) { if (dist[i] == Integer.MAX_VALUE) return -1; answer = Math.max(answer, dist[i]); }
        return answer;
    }
}`,
  "cheapest-flights-k-stops": `import java.util.*;

class Solution {
    public int findCheapestPrice(int n, int[][] flights, int src, int dst, int k) {
        int[] dist = new int[n]; Arrays.fill(dist, Integer.MAX_VALUE); dist[src] = 0;
        for (int i = 0; i <= k; i++) { int[] next = dist.clone(); for (int[] f : flights) if (dist[f[0]] != Integer.MAX_VALUE && dist[f[0]] + f[2] < next[f[1]]) next[f[1]] = dist[f[0]] + f[2]; dist = next; }
        return dist[dst] == Integer.MAX_VALUE ? -1 : dist[dst];
    }
}`,
  "accounts-merge": `import java.util.*;

class Solution {
    private int find(int[] parent, int x) { if (parent[x] != x) parent[x] = find(parent, parent[x]); return parent[x]; }
    public List<List<String>> accountsMerge(List<List<String>> accounts) {
        int n = accounts.size(); int[] parent = new int[n]; for (int i = 0; i < n; i++) parent[i] = i;
        Map<String, Integer> owner = new HashMap<>();
        for (int i = 0; i < n; i++) for (int j = 1; j < accounts.get(i).size(); j++) { String email = accounts.get(i).get(j); if (owner.containsKey(email)) parent[find(parent, i)] = find(parent, owner.get(email)); else owner.put(email, i); }
        Map<Integer, TreeSet<String>> groups = new HashMap<>();
        for (String email : owner.keySet()) groups.computeIfAbsent(find(parent, owner.get(email)), x -> new TreeSet<>()).add(email);
        List<List<String>> result = new ArrayList<>();
        for (Map.Entry<Integer, TreeSet<String>> e : groups.entrySet()) { List<String> row = new ArrayList<>(); row.add(accounts.get(e.getKey()).get(0)); row.addAll(e.getValue()); result.add(row); }
        return result;
    }
}`,
  "swim-in-rising-water": `import java.util.*;

class Solution {
    public int swimInWater(int[][] grid) {
        int n = grid.length; boolean[][] seen = new boolean[n][n];
        PriorityQueue<int[]> pq = new PriorityQueue<>(Comparator.comparingInt(a -> a[0])); pq.offer(new int[]{grid[0][0], 0, 0});
        int[][] dirs = {{1,0},{-1,0},{0,1},{0,-1}};
        while (!pq.isEmpty()) { int[] cur = pq.poll(); int t = cur[0], r = cur[1], c = cur[2]; if (seen[r][c]) continue; seen[r][c] = true; if (r == n - 1 && c == n - 1) return t; for (int[] d : dirs) { int nr = r + d[0], nc = c + d[1]; if (nr >= 0 && nr < n && nc >= 0 && nc < n && !seen[nr][nc]) pq.offer(new int[]{Math.max(t, grid[nr][nc]), nr, nc}); } }
        return -1;
    }
}`,
  "min-cost-connect-points": `import java.util.*;

class Solution {
    public int minCostConnectPoints(int[][] points) {
        int n = points.length, answer = 0; boolean[] used = new boolean[n]; int[] best = new int[n]; Arrays.fill(best, Integer.MAX_VALUE); best[0] = 0;
        for (int step = 0; step < n; step++) { int u = -1; for (int i = 0; i < n; i++) if (!used[i] && (u == -1 || best[i] < best[u])) u = i; used[u] = true; answer += best[u]; for (int v = 0; v < n; v++) if (!used[v]) best[v] = Math.min(best[v], Math.abs(points[u][0] - points[v][0]) + Math.abs(points[u][1] - points[v][1])); }
        return answer;
    }
}`,
  "serialize-deserialize-binary-tree": `import java.util.*;

public class Codec {
    public String serialize(TreeNode root) {
        StringBuilder out = new StringBuilder(); Queue<TreeNode> q = new LinkedList<>();
        if (root == null) return "#,";
        q.offer(root);
        while (!q.isEmpty()) { TreeNode node = q.poll(); if (node == null) { out.append("#,"); continue; } out.append(node.val).append(','); q.offer(node.left); q.offer(node.right); }
        return out.toString();
    }
    public TreeNode deserialize(String data) {
        String[] values = data.split(","); if (values.length == 0 || values[0].equals("#")) return null;
        TreeNode root = new TreeNode(Integer.parseInt(values[0])); Queue<TreeNode> q = new ArrayDeque<>(); q.offer(root); int i = 1;
        while (!q.isEmpty() && i < values.length) { TreeNode node = q.poll(); if (!values[i].equals("#")) { node.left = new TreeNode(Integer.parseInt(values[i])); q.offer(node.left); } i++; if (i < values.length && !values[i].equals("#")) { node.right = new TreeNode(Integer.parseInt(values[i])); q.offer(node.right); } i++; }
        return root;
    }
}`,
  "binary-tree-max-path-sum": `class Solution {
    private int best;
    public int maxPathSum(TreeNode root) { best = Integer.MIN_VALUE; gain(root); return best; }
    private int gain(TreeNode node) { if (node == null) return 0; int left = Math.max(0, gain(node.left)), right = Math.max(0, gain(node.right)); best = Math.max(best, node.val + left + right); return node.val + Math.max(left, right); }
}`,
  "lca-binary-tree": `class Solution {
    public TreeNode lowestCommonAncestor(TreeNode root, TreeNode p, TreeNode q) {
        if (root == null || root == p || root == q) return root;
        TreeNode left = lowestCommonAncestor(root.left, p, q), right = lowestCommonAncestor(root.right, p, q);
        if (left != null && right != null) return root;
        return left != null ? left : right;
    }
}`,
  "word-search-ii": `import java.util.*;

class Solution {
    private static class Trie { Trie[] next = new Trie[26]; String word; }
    private final List<String> result = new ArrayList<>();
    public List<String> findWords(char[][] board, String[] words) {
        Trie root = new Trie();
        for (String word : words) { Trie node = root; for (char c : word.toCharArray()) { int x = c - 'a'; if (node.next[x] == null) node.next[x] = new Trie(); node = node.next[x]; } node.word = word; }
        for (int r = 0; r < board.length; r++) for (int c = 0; c < board[0].length; c++) dfs(board, r, c, root);
        return result;
    }
    private void dfs(char[][] b, int r, int c, Trie node) {
        char ch = b[r][c]; if (ch == '#' || node.next[ch - 'a'] == null) return;
        node = node.next[ch - 'a']; if (node.word != null) { result.add(node.word); node.word = null; }
        b[r][c] = '#'; if (r > 0) dfs(b, r - 1, c, node); if (c > 0) dfs(b, r, c - 1, node); if (r + 1 < b.length) dfs(b, r + 1, c, node); if (c + 1 < b[0].length) dfs(b, r, c + 1, node); b[r][c] = ch;
    }
}`,
  "design-search-autocomplete": `import java.util.*;

class AutocompleteSystem {
    private static class Node { Map<Character, Node> next = new HashMap<>(); Map<String, Integer> counts = new HashMap<>(); }
    private final Node root = new Node(); private final StringBuilder current = new StringBuilder(); private Node cursor = root;
    public AutocompleteSystem(String[] sentences, int[] times) { for (int i = 0; i < sentences.length; i++) addSentence(sentences[i], times[i]); }
    private void addSentence(String sentence, int count) { Node node = root; for (char c : sentence.toCharArray()) { node = node.next.computeIfAbsent(c, x -> new Node()); node.counts.put(sentence, node.counts.getOrDefault(sentence, 0) + count); } }
    public List<String> input(char c) {
        if (c == '#') { addSentence(current.toString(), 1); current.setLength(0); cursor = root; return new ArrayList<>(); }
        current.append(c); if (cursor != null) cursor = cursor.next.get(c); if (cursor == null) return new ArrayList<>();
        List<String> matches = new ArrayList<>(cursor.counts.keySet());
        matches.sort((a, b) -> { int byCount = Integer.compare(cursor.counts.get(b), cursor.counts.get(a)); return byCount != 0 ? byCount : a.compareTo(b); });
        return matches.subList(0, Math.min(3, matches.size()));
    }
}`,
  "longest-palindromic-substring": `class Solution {
    public String longestPalindrome(String s) {
        int start = 0, best = 0;
        for (int i = 0; i < s.length(); i++) { int a = expand(s, i, i), b = expand(s, i, i + 1), len = Math.max(a, b); if (len > best) { best = len; start = i - (len - 1) / 2; } }
        return s.substring(start, start + best);
    }
    private int expand(String s, int l, int r) { while (l >= 0 && r < s.length() && s.charAt(l) == s.charAt(r)) { l--; r++; } return r - l - 1; }
}`,
  "edit-distance": `class Solution {
    public int minDistance(String word1, String word2) {
        int m = word1.length(), n = word2.length(); int[] dp = new int[n + 1]; for (int j = 0; j <= n; j++) dp[j] = j;
        for (int i = 1; i <= m; i++) { int diagonal = dp[0]; dp[0] = i; for (int j = 1; j <= n; j++) { int old = dp[j]; if (word1.charAt(i - 1) == word2.charAt(j - 1)) dp[j] = diagonal; else dp[j] = 1 + Math.min(Math.min(dp[j], dp[j - 1]), diagonal); diagonal = old; } }
        return dp[n];
    }
}`,
  "regular-expression-matching": `class Solution {
    public boolean isMatch(String s, String p) {
        boolean[][] dp = new boolean[s.length() + 1][p.length() + 1]; dp[0][0] = true;
        for (int j = 2; j <= p.length(); j++) if (p.charAt(j - 1) == '*') dp[0][j] = dp[0][j - 2];
        for (int i = 1; i <= s.length(); i++) for (int j = 1; j <= p.length(); j++) {
            char pc = p.charAt(j - 1);
            if (pc == '.' || pc == s.charAt(i - 1)) dp[i][j] = dp[i - 1][j - 1];
            else if (pc == '*') { dp[i][j] = dp[i][j - 2]; char prev = p.charAt(j - 2); if (prev == '.' || prev == s.charAt(i - 1)) dp[i][j] |= dp[i - 1][j]; }
        }
        return dp[s.length()][p.length()];
    }
}`,
  "distinct-subsequences": `class Solution {
    public int numDistinct(String s, String t) {
        long[] dp = new long[t.length() + 1]; dp[0] = 1;
        for (char c : s.toCharArray()) for (int j = t.length(); j >= 1; j--) if (c == t.charAt(j - 1)) dp[j] += dp[j - 1];
        return (int) dp[t.length()];
    }
}`,
  "burst-balloons": `class Solution {
    public int maxCoins(int[] nums) {
        int n = nums.length; int[] a = new int[n + 2]; a[0] = a[n + 1] = 1; System.arraycopy(nums, 0, a, 1, n);
        int[][] dp = new int[n + 2][n + 2];
        for (int len = 1; len <= n; len++) for (int l = 1; l + len - 1 <= n; l++) { int r = l + len - 1; for (int k = l; k <= r; k++) dp[l][r] = Math.max(dp[l][r], a[l - 1] * a[k] * a[r + 1] + dp[l][k - 1] + dp[k + 1][r]); }
        return dp[1][n];
    }
}`,
  "longest-increasing-subsequence": `import java.util.*;

class Solution {
    public int lengthOfLIS(int[] nums) {
        int[] tails = new int[nums.length]; int size = 0;
        for (int x : nums) { int i = Arrays.binarySearch(tails, 0, size, x); if (i < 0) i = -i - 1; tails[i] = x; if (i == size) size++; }
        return size;
    }
}`,
  "best-time-stock-iv": `import java.util.*;

class Solution {
    public int maxProfit(int k, int[] prices) {
        if (k == 0 || prices.length == 0) return 0;
        if (k >= prices.length / 2) { int profit = 0; for (int i = 1; i < prices.length; i++) profit += Math.max(0, prices[i] - prices[i - 1]); return profit; }
        int[] buy = new int[k + 1], sell = new int[k + 1]; Arrays.fill(buy, Integer.MIN_VALUE / 2);
        for (int price : prices) for (int t = 1; t <= k; t++) { buy[t] = Math.max(buy[t], sell[t - 1] - price); sell[t] = Math.max(sell[t], buy[t] + price); }
        return sell[k];
    }
}`,
  "coin-change": `import java.util.*;

class Solution {
    public int coinChange(int[] coins, int amount) {
        int[] dp = new int[amount + 1]; Arrays.fill(dp, amount + 1); dp[0] = 0;
        for (int coin : coins) for (int x = coin; x <= amount; x++) dp[x] = Math.min(dp[x], dp[x - coin] + 1);
        return dp[amount] > amount ? -1 : dp[amount];
    }
}`,
  "partition-equal-subset-sum": `class Solution {
    public boolean canPartition(int[] nums) {
        int sum = 0; for (int x : nums) sum += x; if ((sum & 1) == 1) return false;
        int target = sum / 2; boolean[] dp = new boolean[target + 1]; dp[0] = true;
        for (int x : nums) for (int s = target; s >= x; s--) dp[s] |= dp[s - x];
        return dp[target];
    }
}`,
  "house-robber-iii": `class Solution {
    public int rob(TreeNode root) { int[] result = dfs(root); return Math.max(result[0], result[1]); }
    // returns {best when this node is skipped, best when it is robbed}
    private int[] dfs(TreeNode node) { if (node == null) return new int[]{0, 0}; int[] l = dfs(node.left), r = dfs(node.right); return new int[]{Math.max(l[0], l[1]) + Math.max(r[0], r[1]), node.val + l[0] + r[0]}; }
}`,
  "merge-intervals": `import java.util.*;

class Solution {
    public int[][] merge(int[][] intervals) {
        if (intervals.length == 0) return new int[0][2];
        Arrays.sort(intervals, Comparator.comparingInt(a -> a[0])); List<int[]> out = new ArrayList<>();
        for (int[] interval : intervals) { if (out.isEmpty() || out.get(out.size() - 1)[1] < interval[0]) out.add(interval.clone()); else out.get(out.size() - 1)[1] = Math.max(out.get(out.size() - 1)[1], interval[1]); }
        return out.toArray(new int[out.size()][]);
    }
}`,
  "meeting-rooms-ii": `import java.util.*;

class Solution {
    public int minMeetingRooms(int[][] intervals) {
        Arrays.sort(intervals, Comparator.comparingInt(a -> a[0])); PriorityQueue<Integer> ends = new PriorityQueue<>(); int best = 0;
        for (int[] meeting : intervals) { while (!ends.isEmpty() && ends.peek() <= meeting[0]) ends.poll(); ends.offer(meeting[1]); best = Math.max(best, ends.size()); }
        return best;
    }
}`,
  "employee-free-time": `import java.util.*;

class Solution {
    public List<Interval> employeeFreeTime(List<List<Interval>> schedule) {
        List<Interval> all = new ArrayList<>(); for (List<Interval> row : schedule) all.addAll(row);
        all.sort(Comparator.comparingInt(a -> a.start)); List<Interval> free = new ArrayList<>(); int end = all.get(0).end;
        for (int i = 1; i < all.size(); i++) { Interval cur = all.get(i); if (cur.start > end) free.add(new Interval(end, cur.start)); end = Math.max(end, cur.end); }
        return free;
    }
}`,
  "my-calendar-iii": `import java.util.*;

class MyCalendarThree {
    private final TreeMap<Integer, Integer> delta = new TreeMap<>();
    public int book(int startTime, int endTime) {
        delta.merge(startTime, 1, Integer::sum); delta.merge(endTime, -1, Integer::sum);
        int active = 0, best = 0; for (int change : delta.values()) { active += change; best = Math.max(best, active); }
        return best;
    }
}`,
  "candy": `class Solution {
    public int candy(int[] ratings) {
        int n = ratings.length; int[] candy = new int[n]; java.util.Arrays.fill(candy, 1);
        for (int i = 1; i < n; i++) if (ratings[i] > ratings[i - 1]) candy[i] = candy[i - 1] + 1;
        for (int i = n - 2; i >= 0; i--) if (ratings[i] > ratings[i + 1]) candy[i] = Math.max(candy[i], candy[i + 1] + 1);
        int total = 0; for (int x : candy) total += x; return total;
    }
}`
};

window.DSA_JAVA_TEMPLATES = {
  "sliding-window": `Map<Character, Integer> freq = new HashMap<>();
int left = 0, best = 0;
for (int right = 0; right < s.length(); right++) {
    char added = s.charAt(right);
    freq.put(added, freq.getOrDefault(added, 0) + 1);
    while (freq.size() > k) {
        char removed = s.charAt(left++);
        int count = freq.get(removed) - 1;
        if (count == 0) freq.remove(removed);
        else freq.put(removed, count);
    }
    best = Math.max(best, right - left + 1);
}`,
  "binary-search-answer": `import java.util.function.LongPredicate;

long minFeasible(long lo, long hi, LongPredicate feasible) {
while (lo < hi) {
    long mid = lo + (hi - lo) / 2;
    if (feasible.test(mid)) hi = mid;
    else lo = mid + 1;
}
return lo;`,
  "monotonic-stack-queue": `Deque<Integer> stack = new ArrayDeque<>();
int best = 0;
for (int i = 0; i <= heights.length; i++) {
    int current = i == heights.length ? 0 : heights[i];
    while (!stack.isEmpty() && heights[stack.peek()] > current) {
        int height = heights[stack.pop()];
        int left = stack.isEmpty() ? -1 : stack.peek();
        best = Math.max(best, height * (i - left - 1));
    }
    stack.push(i);
}`,
  "heaps-priority-queue": `PriorityQueue<Integer> lower = new PriorityQueue<>(Collections.reverseOrder());
PriorityQueue<Integer> upper = new PriorityQueue<>();
lower.offer(value);
upper.offer(lower.poll());
if (upper.size() > lower.size()) lower.offer(upper.poll());
double median = lower.size() > upper.size() ? lower.peek() : ((long) lower.peek() + upper.peek()) / 2.0;`,
  "graphs-dfs-bfs-topo": `List<List<Integer>> graph = new ArrayList<>();
int[] indegree = new int[numNodes];
for (int i = 0; i < numNodes; i++) graph.add(new ArrayList<>());
for (int[] edge : edges) { graph.get(edge[0]).add(edge[1]); indegree[edge[1]]++; }
Queue<Integer> ready = new ArrayDeque<>();
for (int i = 0; i < numNodes; i++) if (indegree[i] == 0) ready.offer(i);
while (!ready.isEmpty()) {
    int node = ready.poll();
    for (int next : graph.get(node)) if (--indegree[next] == 0) ready.offer(next);
}`,
  "shortest-paths-dsu": `int find(int[] parent, int x) {
    if (parent[x] != x) parent[x] = find(parent, parent[x]);
    return parent[x];
}
void union(int[] parent, int[] size, int a, int b) {
    int rootA = find(parent, a), rootB = find(parent, b);
    if (rootA == rootB) return;
    if (size[rootA] < size[rootB]) { int temp = rootA; rootA = rootB; rootB = temp; }
    parent[rootB] = rootA;
    size[rootA] += size[rootB];
}`,
  "trees-lca-tries": `class TrieNode {
    TrieNode[] children = new TrieNode[26];
    boolean terminal;
}
void insert(TrieNode root, String word) {
    TrieNode node = root;
    for (char c : word.toCharArray()) {
        int index = c - 'a';
        if (node.children[index] == null) node.children[index] = new TrieNode();
        node = node.children[index];
    }
    node.terminal = true;
}`,
  "dp-strings-intervals": `interface Gain { int apply(int left, int split, int right); }

int intervalDP(int n, Gain gain) {
    int[][] dp = new int[n][n];
    for (int len = 2; len < n; len++) {
        for (int left = 0; left + len < n; left++) {
            int right = left + len;
            for (int split = left + 1; split < right; split++) {
                dp[left][right] = Math.max(dp[left][right],
                    dp[left][split] + dp[split][right] + gain.apply(left, split, right));
            }
        }
    }
    return dp[0][n - 1];
}`,
  "dp-state-optimization": `boolean[] possible = new boolean[target + 1];
possible[0] = true;
for (int value : values) for (int sum = target; sum >= value; sum--) possible[sum] |= possible[sum - value];
return possible[target];`,
  "intervals-sweep-greedy": `TreeMap<Integer, Integer> delta = new TreeMap<>();
for (int[] interval : intervals) {
    delta.merge(interval[0], 1, Integer::sum);
    delta.merge(interval[1], -1, Integer::sum);
}
int active = 0, maximum = 0;
for (int change : delta.values()) { active += change; maximum = Math.max(maximum, active); }`
};
