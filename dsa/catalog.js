// =========================================================================
// Data structures and algorithms patterns and problems
// =========================================================================
const PATTERNS = [
  // -----------------------------------------------------------------------
  // 1. SLIDING WINDOW & TWO POINTERS
  // -----------------------------------------------------------------------
  {
    id: "sliding-window",
    badge: "SW",
    name: "Sliding Window & Two Pointers",
    shortName: "Sliding Window",
    coreIdea: "Maintain a contiguous window [L, R] or two converging pointers over a linear sequence so each element enters and leaves at most once (O(N) amortized), preserving a monotonic invariant that eliminates nested O(N²) scans.",
    signals: [
      "Contiguous subarray or substring optimization (shortest, longest, or count).",
      "Monotonicity: expanding R restores/breaks validity while shrinking L restores optimality.",
      "'Exactly K distinct' -> decompose into atMost(K) - atMost(K - 1).",
      "Sorted array pair/triplet/water-trapping queries requiring O(N) time and O(1) space."
    ],
    complexity: {
      time: "O(N) amortized — both pointers advance at most N times.",
      space: "O(1) for fixed ASCII/two-pointer, or O(K) for hash maps.",
      pitfalls: "Negative numbers break window monotonicity (switch to Prefix Sum + HashMap or Monotonic Deque). Watch off-by-one window lengths (R - L + 1) and stale map keys with 0 frequency."
    },
    problems: [
      {
        id: "min-window-substring",
        title: "Minimum Window Substring",
        difficulty: "Hard",
        tags: ["sliding-window", "hash-map", "string"],
        summary: "Given strings s and t, return the shortest substring of s that contains every character of t (including duplicates), or empty string if none exists.",
        coreIdea: "Track `missing` characters needed from `t` in a 128-int array. Expand `right` until `missing == 0`, then greedily advance `left` while `missing == 0` to record the minimum window.",
        time: "O(|s| + |t|)",
        space: "O(1)",
        followUp: "How would you run this over a petabyte distributed log stream where `t` has 10⁴ unique tokens? Maintain a linked hash map or min-heap of last-seen timestamps per required token to evict the oldest token in O(log |t|).",
      },
      {
        id: "longest-substring-k-distinct",
        title: "Longest Substring with At Most K Distinct Characters",
        difficulty: "Medium",
        tags: ["sliding-window", "hash-map", "stream"],
        summary: "Given a string s and an integer k, return the length of the longest substring of s that contains at most k distinct characters.",
        coreIdea: "Expand `right` and increment `freq[s[right]]`. Whenever `freq.size() > k`, shrink `left` and erase characters whose count hits 0. Update max length at every step.",
        time: "O(N)",
        space: "O(K)",
        followUp: "What if `s` is a disk-backed character stream and you cannot randomly access `s[left]`? Store a Doubly Linked List + HashMap (LRU-style) of `(char -> lastSeenIndex)` to jump `left` directly to `minLastSeen + 1` in O(1).",
      },
      {
        id: "subarrays-k-different-integers",
        title: "Subarrays with K Different Integers",
        difficulty: "Hard",
        tags: ["sliding-window", "at-most-k", "math"],
        summary: "Given an integer array nums and an integer k, return the number of contiguous subarrays with exactly k distinct integers.",
        coreIdea: "Exact-K isn't monotonic for shrinking, so use the identity `exact(K) = atMost(K) - atMost(K - 1)`. For `atMost(K)`, every valid window `[left, right]` contributes `right - left + 1` subarrays ending at `right`.",
        time: "O(N)",
        space: "O(N)",
        followUp: "Can you compute this in a single pass without calling `atMost` twice? Maintain two left pointers (`leftFar` for `atMost(K)` and `leftNear` for `atMost(K-1)`) so each `right` adds `leftNear - leftFar`.",
      },
      {
        id: "trapping-rain-water",
        title: "Trapping Rain Water",
        difficulty: "Hard",
        tags: ["two-pointers", "prefix-max", "array"],
        summary: "Given n non-negative integers representing an elevation map where each bar has width 1, compute how much water it can trap after raining.",
        coreIdea: "Water at `i` is `min(maxLeft[i], maxRight[i]) - height[i]`. With two pointers `l, r`, if `height[l] <= height[r]`, then `leftMax` is guaranteed to be the bottleneck at `l` regardless of unseen taller bars to the right.",
        time: "O(N)",
        space: "O(1)",
        followUp: "Extend to a 2D terrain matrix (Trapping Rain Water II). Push all perimeter cells into a min-heap and run multi-source Dijkstra inward, tracking the max boundary height encountered.",
      },
      {
        id: "longest-repeating-char-replacement",
        title: "Longest Repeating Character Replacement",
        difficulty: "Medium",
        tags: ["sliding-window", "frequency-array"],
        summary: "Given an uppercase string s and integer k, you can replace at most k characters with any uppercase letter. Return the length of the longest substring containing the same letter.",
        coreIdea: "A window `[left, right]` is valid iff `(right - left + 1) - maxFreq <= k`. Key insight: we never need to decrement `maxFreq` when shrinking, because a smaller `maxFreq` can never produce a longer window than our historical best.",
        time: "O(N)",
        space: "O(1)",
        followUp: "What if the alphabet is full Unicode (10⁵ distinct symbols) instead of 26 uppercase letters? Use a hash map for counts; the non-decreasing `maxFreq` trick still keeps the algorithm strictly O(N) without needing a heap.",
      }
    ]
  },

  // -----------------------------------------------------------------------
  // 2. BINARY SEARCH ON ANSWER & PARTITIONING
  // -----------------------------------------------------------------------
  {
    id: "binary-search-answer",
    badge: "BS",
    name: "Binary Search on Answer & Partitioning",
    shortName: "Binary Search",
    coreIdea: "Binary search the monotonic feasibility space [lo, hi] of the answer itself using an O(N) greedy predicate `feasible(mid)`, or binary search a partition cut in sorted arrays to achieve O(log(min(M, N))).",
    signals: [
      "'Minimize the maximum', 'maximize the minimum', or 'K-th smallest distance/sum'.",
      "Feasibility predicate is monotonic (FFF...TTT) over a bounded numeric range.",
      "Two sorted arrays or rotated sorted array requiring O(log N) search."
    ],
    complexity: {
      time: "O(N log(Range)) for search-on-answer; O(log N) for array partitioning.",
      space: "O(1) auxiliary space.",
      pitfalls: "Avoid overflow in `lo + hi` (`lo + (hi - lo) / 2`). When searching for max-feasible (`lo = mid`), bias `mid` upward (`lo + (hi - lo + 1) / 2`) to prevent infinite loops."
    },
    problems: [
      {
        id: "median-two-sorted-arrays",
        title: "Median of Two Sorted Arrays",
        difficulty: "Hard",
        tags: ["binary-search", "partitioning", "divide-and-conquer"],
        summary: "Given two sorted arrays nums1 and nums2 of sizes m and n, return the median of the two sorted arrays in O(log(m+n)) time.",
        coreIdea: "Binary search the partition index `i` in the smaller array `A`. The cut in `B` is fixed at `j = (m + n + 1) / 2 - i`. A valid median cut satisfies `A[i-1] <= B[j]` and `B[j-1] <= A[i]`.",
        time: "O(log(min(M, N)))",
        space: "O(1)",
        followUp: "How do you find the median across K sorted arrays sharded across K machines? Binary search on the value range `[globalMin, globalMax]` and issue parallel RPCs to count elements `<= mid` on each shard.",
      },
      {
        id: "split-array-largest-sum",
        title: "Split Array Largest Sum",
        difficulty: "Hard",
        tags: ["binary-search-on-answer", "greedy"],
        summary: "Split non-negative integer array nums into k non-empty contiguous subarrays such that the largest subarray sum is minimized.",
        coreIdea: "Answer lies in `[max(nums), sum(nums)]`. For a candidate max-sum `mid`, greedily pack elements into the current subarray until exceeding `mid`, then start a new subarray. Feasible if total subarrays <= k.",
        time: "O(N log(Sum))",
        space: "O(1)",
        followUp: "What if `nums` contains negative numbers? Greedy feasibility loses monotonicity; switch to DP `dp[i][j]` with prefix sums in O(N²·K).",
      },
      {
        id: "capacity-to-ship-packages",
        title: "Capacity To Ship Packages Within D Days",
        difficulty: "Medium",
        tags: ["binary-search-on-answer", "greedy"],
        summary: "Given package weights on a conveyor belt that must be shipped in order within `days` days, return the minimum ship weight capacity.",
        coreIdea: "Search `[max(weights), sum(weights)]`. Greedily load packages onto the current day's ship until the next package overflows `mid`, incrementing the day count.",
        time: "O(N log(Sum))",
        space: "O(1)",
        followUp: "If packages can be reordered arbitrarily, this becomes NP-hard Bin Packing. In production logistics, use First-Fit Decreasing (FFD) or integer linear programming (ILP) with time limits.",
      },
      {
        id: "search-rotated-sorted-array",
        title: "Search in Rotated Sorted Array",
        difficulty: "Medium",
        tags: ["binary-search", "rotated-array"],
        summary: "Given a rotated sorted array of distinct integers and a target, return the index of target in O(log N) time, or -1 if not found.",
        coreIdea: "At any `mid`, at least one half `[lo, mid]` or `[mid, hi]` is strictly sorted. Check which half is sorted (`nums[lo] <= nums[mid]`), then test if `target` falls within that sorted half's range.",
        time: "O(log N)",
        space: "O(1)",
        followUp: "What if duplicates are allowed (Search in Rotated Sorted Array II)? When `nums[lo] == nums[mid] == nums[hi]`, you cannot tell which half is sorted, so shrink `lo++` and `hi--`, degrading worst-case time to O(N).",
      },
      {
        id: "kth-smallest-pair-distance",
        title: "Find K-th Smallest Pair Distance",
        difficulty: "Hard",
        tags: ["binary-search-on-answer", "two-pointers", "sorting"],
        summary: "Given an integer array nums and an integer k, return the k-th smallest distance among all pairs (nums[i], nums[j]) where 0 <= i < j < n.",
        coreIdea: "Sort `nums`. Binary search the distance `mid` in `[0, nums.back() - nums[0]]`. Count pairs with distance `<= mid` in O(N) using a sliding window (`while nums[r] - nums[l] > mid: l++`).",
        time: "O(N log N + N log(MaxDiff))",
        space: "O(1)",
        followUp: "How would you find the k-th smallest pairwise Euclidean distance in 2D space? Sort by x-coordinate and use a sweep-line + spatial grid/BST to count pairs within radius `mid`.",
      }
    ]
  },

  // -----------------------------------------------------------------------
  // 3. MONOTONIC STACK & QUEUE
  // -----------------------------------------------------------------------
  {
    id: "monotonic-stack-queue",
    badge: "MS",
    name: "Monotonic Stack & Queue",
    shortName: "Monotonic Stack",
    coreIdea: "Maintain a stack or deque of indices with strictly monotonic values. Popping an element when a new element violates monotonicity yields its exact Next/Previous Greater/Smaller boundary in O(1) amortized time.",
    signals: [
      "Next Greater / Previous Smaller element, or span/width bounded by min/max.",
      "Histogram area, maximal binary rectangle, or sum of subarray minimums.",
      "Sliding window maximum/minimum in strict O(N) time (Monotonic Deque)."
    ],
    complexity: {
      time: "O(N) — each index is pushed once and popped at most once.",
      space: "O(N) for the stack or O(K) for a sliding-window deque.",
      pitfalls: "Duplicate values cause double-counting in contribution problems! Always use strict `<` on one boundary and non-strict `<=` on the other. Append a sentinel `0` at `i == n` to flush histograms."
    },
    problems: [
      {
        id: "largest-rectangle-histogram",
        title: "Largest Rectangle in Histogram",
        difficulty: "Hard",
        tags: ["monotonic-stack", "histogram"],
        summary: "Given an array of bar heights (width 1 each), return the area of the largest rectangle in the histogram.",
        coreIdea: "Maintain an increasing stack of indices. When `heights[i] < heights[st.top()]`, the popped bar's right boundary is `i` and left boundary is the new `st.top()` (or `-1`). Use a sentinel `0` at `i == n` to flush.",
        time: "O(N)",
        space: "O(N)",
        followUp: "How would you compute this on a streaming histogram where bars arrive online and you need periodic queries? Use a Cartesian tree or segment tree with range-min queries.",
      },
      {
        id: "sliding-window-maximum",
        title: "Sliding Window Maximum",
        difficulty: "Hard",
        tags: ["monotonic-deque", "sliding-window"],
        summary: "Given an array nums and a sliding window of size k moving left to right by 1, return the maximum element in each window.",
        coreIdea: "Keep a decreasing deque of indices. Evict `dq.front()` if `<= i - k`. Evict `dq.back()` while `nums[dq.back()] <= nums[i]` since smaller earlier elements can never be the max. `nums[dq.front()]` is the window max.",
        time: "O(N)",
        space: "O(K)",
        followUp: "How do you compute sliding window max in a distributed stream processor (e.g., Flink) with out-of-order events? Use a Two-Stack Queue or a Segment Tree over fixed tumbling-window panes.",
      },
      {
        id: "sum-of-subarray-minimums",
        title: "Sum of Subarray Minimums",
        difficulty: "Medium",
        tags: ["monotonic-stack", "contribution"],
        summary: "Given an integer array arr, return the sum of min(b) over all contiguous subarrays b of arr, modulo 10^9 + 7.",
        coreIdea: "Contribution technique: `arr[mid]` is the minimum for `(mid - left) * (right - mid)` subarrays, where `left` is Previous Strictly Smaller and `right` is Next Smaller-or-Equal (asymmetry prevents duplicate double-counting).",
        time: "O(N)",
        space: "O(N)",
        followUp: "Extend this to Sum of Subarray Ranges (`max - min` over all subarrays). Run this exact contribution pass twice (once for max, once for min) and subtract in O(N).",
      },
      {
        id: "maximal-rectangle",
        title: "Maximal Rectangle",
        difficulty: "Hard",
        tags: ["monotonic-stack", "matrix", "histogram"],
        summary: "Given a rows x cols binary matrix filled with '0's and '1's, find the largest rectangle containing only '1's and return its area.",
        coreIdea: "Treat each row as the base of a histogram: `heights[c] = (matrix[r][c] == '1') ? heights[c] + 1 : 0`. Run Largest Rectangle in Histogram on `heights` for every row.",
        time: "O(R · C)",
        space: "O(C)",
        followUp: "What if the matrix is sparse (10⁶ x 10⁶ with only 10⁴ '1's)? Compress coordinates or iterate only over active column intervals per row to avoid O(R·C) memory/time.",
      },
      {
        id: "daily-temperatures",
        title: "Daily Temperatures",
        difficulty: "Medium",
        tags: ["monotonic-stack", "next-greater"],
        summary: "Given an array of daily temperatures, return an array where answer[i] is the number of days you have to wait after day i to get a warmer temperature (0 if none).",
        coreIdea: "Maintain a monotonic decreasing stack of unresolved day indices. When `temperatures[i] > temperatures[st.top()]`, pop `prev` and set `ans[prev] = i - prev`.",
        time: "O(N)",
        space: "O(N)",
        followUp: "Can you achieve O(1) auxiliary space (excluding output)? Iterate right-to-left and jump forward using already-computed `ans[j]` offsets (skip-list style jumps).",
      }
    ]
  },

  // -----------------------------------------------------------------------
  // 4. HEAPS / PRIORITY QUEUE & TOP-K
  // -----------------------------------------------------------------------
  {
    id: "heaps-priority-queue",
    badge: "PQ",
    name: "Heaps / Priority Queue & Top-K",
    shortName: "Heaps & Top-K",
    coreIdea: "Use binary heaps to dynamically extract the global min/max in O(log K). Pair a max-heap + min-heap for streaming medians, or combine a heap with a cooldown queue/sorting for greedy scheduling.",
    signals: [
      "K-way merge of sorted streams, Top-K frequent/largest, or streaming median.",
      "Greedy task/capital scheduling where available options unlock dynamically.",
      "Rearranging elements to avoid adjacent duplicates (always pick highest-frequency available)."
    ],
    complexity: {
      time: "O(N log K) for K-way merge / Top-K; O(log N) per insert for Two Heaps.",
      space: "O(K) or O(N).",
      pitfalls: "C++ `priority_queue` is a MAX-heap by default (pass `greater<>` for min-heap). Python `heapq` is a MIN-heap (negate values for max-heap)."
    },
    problems: [
      {
        id: "merge-k-sorted-lists",
        title: "Merge k Sorted Lists",
        difficulty: "Hard",
        tags: ["heap", "linked-list", "k-way-merge"],
        summary: "Given an array of k sorted linked lists, merge all of them into one sorted linked list and return its head.",
        coreIdea: "Insert the head of each non-empty list into a min-heap keyed by `node->val`. Pop the smallest node, append to the output list, and push `node->next` if non-null.",
        time: "O(N log K)",
        space: "O(K)",
        followUp: "How does this scale to external merge sort on 100GB of disk chunks with 4GB RAM? Use buffered I/O blocks per chunk and a K-way loser tree to minimize cache misses and disk seeks.",
      },
      {
        id: "find-median-data-stream",
        title: "Find Median from Data Stream",
        difficulty: "Hard",
        tags: ["two-heaps", "design", "streaming"],
        summary: "Design a data structure supporting `addNum(int num)` and `findMedian()` for an incoming stream of integers.",
        coreIdea: "Maintain max-heap `lo` and min-heap `hi` with invariant `lo.size() == hi.size()` or `lo.size() == hi.size() + 1`, and `lo.top() <= hi.top()`.",
        time: "O(log N) add, O(1) median",
        space: "O(N)",
        followUp: "For petabyte-scale distributed telemetry streams where exact memory is impossible, use a mergeable quantile sketch like t-digest or DDSketch.",
      },
      {
        id: "task-scheduler",
        title: "Task Scheduler",
        difficulty: "Medium",
        tags: ["heap", "greedy", "math"],
        summary: "Given a list of CPU tasks and a cooldown interval n between identical tasks, return the minimum number of CPU intervals required to finish all tasks.",
        coreIdea: "Either simulate with a max-heap + cooldown queue, or use the direct greedy frame formula: `(maxFreq - 1) * (n + 1) + countOfMaxFreq`, bounded below by `tasks.size()`.",
        time: "O(N)",
        space: "O(1)",
        followUp: "What if you must output the actual valid schedule order, or tasks have different cooldowns? You must use the max-heap + cooldown min-heap/queue simulation in O(N log Σ).",
      },
      {
        id: "ipo-maximize-capital",
        title: "IPO (Maximize Capital)",
        difficulty: "Hard",
        tags: ["heap", "greedy", "sorting"],
        summary: "Given initial capital w, at most k projects, and arrays profits[i] and capital[i], maximize your final capital by picking up to k distinct affordable projects.",
        coreIdea: "Sort projects by required capital ascending. In each of the k rounds, push all projects with `capital <= w` into a max-heap of profits, then pop the highest profit and add it to `w`.",
        time: "O(N log N)",
        space: "O(N)",
        followUp: "What if projects also have deadlines or expire after a certain round? Maintain an indexed priority queue (or lazy-deletion heap) to evict expired projects before popping.",
      },
      {
        id: "reorganize-string",
        title: "Reorganize String",
        difficulty: "Medium",
        tags: ["heap", "greedy", "string"],
        summary: "Rearrange the characters of string s so that no two adjacent characters are the same. Return empty string if impossible.",
        coreIdea: "Use a max-heap of `(count, char)`. Always pop the top two distinct characters (or hold the previously used char for 1 step) and append to result. Impossible if any char has `count > (n + 1) / 2`.",
        time: "O(N log Σ)",
        space: "O(Σ)",
        followUp: "Generalize to 'Rearrange String k Distance Apart': hold popped characters in a FIFO cooldown queue of size k - 1 before pushing them back into the max-heap.",
      }
    ]
  },

  // -----------------------------------------------------------------------
  // 5. GRAPHS: DFS, BFS & TOPOLOGICAL SORT
  // -----------------------------------------------------------------------
  {
    id: "graphs-dfs-bfs-topo",
    badge: "GR",
    name: "Graphs: DFS, BFS & Topological Sort",
    shortName: "Graphs & Topo",
    coreIdea: "Resolve DAG dependencies via Kahn's BFS (indegree == 0) and propagate critical-path DP along topological order. For unweighted shortest paths with extra state, run BFS on the expanded state graph `(node, state)`.",
    signals: [
      "Prerequisites, build pipelines, alien alphabet ordering, or DAG cycle detection.",
      "Unweighted shortest transformation/path (Word Ladder, grid with obstacle eliminations).",
      "Minimum total time to complete parallel tasks with dependencies (Critical Path)."
    ],
    complexity: {
      time: "O(V + E) for standard DFS/BFS/Kahn's; O(V · S) for state-space BFS.",
      space: "O(V + E) for adjacency list + visited/indegree structures.",
      pitfalls: "Deduplicate edges before incrementing indegree. Mark states visited upon ENQUEUE (not dequeue) to prevent exponential queue blowup."
    },
    problems: [
      {
        id: "course-schedule-ii",
        title: "Course Schedule II",
        difficulty: "Medium",
        tags: ["topological-sort", "kahn-bfs", "dag"],
        summary: "Given numCourses and prerequisite pairs [a, b] (take b before a), return a valid course ordering to finish all courses, or empty array if a cycle exists.",
        coreIdea: "Build directed edges `b -> a` and track `indeg[a]`. Peel off 0-indegree nodes with Kahn's BFS; if fewer than `numCourses` are emitted, a cycle exists.",
        time: "O(V + E)",
        space: "O(V + E)",
        followUp: "If we want the lexicographically smallest valid build order for deterministic CI/CD pipelines, replace the FIFO queue with a min-heap (`priority_queue`).",
      },
      {
        id: "alien-dictionary",
        title: "Alien Dictionary",
        difficulty: "Hard",
        tags: ["topological-sort", "graph", "string"],
        summary: "Given a list of words sorted lexicographically by an alien language's rules, derive the character order or return empty string if invalid.",
        coreIdea: "Compare adjacent words `w1, w2` at their first differing char `c1 != c2` to add edge `c1 -> c2`. Guard the invalid prefix case (`w1.size() > w2.size()` and `w1` starts with `w2`). Run Kahn's BFS.",
        time: "O(C) total chars",
        space: "O(1) (<= 26 chars)",
        followUp: "How would you detect if the alien order is uniquely determined? Check that at every step of Kahn's BFS, `q.size() == 1`.",
      },
      {
        id: "word-ladder",
        title: "Word Ladder",
        difficulty: "Hard",
        tags: ["bfs", "bidirectional-bfs", "graph"],
        summary: "Given beginWord, endWord, and a wordList, return the length of the shortest transformation sequence changing one letter at a time using only dictionary words.",
        coreIdea: "Run Bidirectional BFS from `{beginWord}` and `{endWord}`, always expanding the smaller frontier set. This reduces the search space from `O(b^d)` to `O(b^(d/2))`.",
        time: "O(N · L²)",
        space: "O(N · L)",
        followUp: "In a distributed dictionary service with 10M words, pre-index wildcard patterns (e.g., `h*t -> [hot, hat]`) in a sharded key-value store to avoid generating 26*L probes per hop.",
      },
      {
        id: "shortest-path-obstacles-elimination",
        title: "Shortest Path in a Grid with Obstacles Elimination",
        difficulty: "Hard",
        tags: ["state-space-bfs", "grid", "pruning"],
        summary: "Walk from (0,0) to (m-1,n-1) in a binary grid while eliminating at most k obstacles. Return the minimum steps or -1.",
        coreIdea: "BFS on `(r, c, remK)`. Fast-path: if `k >= m + n - 2`, return `m + n - 2`. Prune states using `bestK[r][c]` = max remaining eliminations seen at `(r, c)`.",
        time: "O(M · N · K)",
        space: "O(M · N)",
        followUp: "If obstacles have arbitrary destruction costs and you have a budget B, switch from BFS to A* search using Manhattan distance as an admissible heuristic.",
      },
      {
        id: "parallel-courses-iii",
        title: "Parallel Courses III",
        difficulty: "Hard",
        tags: ["topological-sort", "dag-dp", "critical-path"],
        summary: "Given n courses, prerequisite edges, and time[i] to complete each course, you can take unlimited courses in parallel once prerequisites finish. Return the minimum months to complete all courses.",
        coreIdea: "Critical-path DP on a DAG using Kahn's topological sort: `finish[v] = max(finish[v], finish[u] + time[v])` for every edge `u -> v`. Answer is `max(finish)`.",
        time: "O(V + E)",
        space: "O(V + E)",
        followUp: "If you only have K parallel workers (like a Bazel build cluster), this becomes NP-hard Precedence-Constrained Scheduling; use Critical Path Method (CPM) list scheduling with a priority queue.",
      }
    ]
  },

  // -----------------------------------------------------------------------
  // 6. SHORTEST PATHS & UNION-FIND (DSU)
  // -----------------------------------------------------------------------
  {
    id: "shortest-paths-dsu",
    badge: "SP",
    name: "Shortest Paths & Union-Find (DSU)",
    shortName: "Dijkstra & DSU",
    coreIdea: "Use Dijkstra's min-heap for non-negative weighted shortest/minimax paths, Bellman-Ford for K-stop constrained paths, and DSU (Path Compression + Union by Size) for dynamic connectivity and Kruskal's MST.",
    signals: [
      "Weighted graph shortest path, minimax bottleneck path, or K-hop constrained cheapest flight.",
      "Dynamic equivalence classes, account/network merging, or Minimum Spanning Tree (MST)."
    ],
    complexity: {
      time: "Dijkstra: O((V + E) log V). Bellman-Ford (K stops): O(K · E). DSU: O(α(N)) per op.",
      space: "O(V + E) for graphs; O(N) for DSU.",
      pitfalls: "Always skip stale Dijkstra heap entries (`if (d > dist[u]) continue;`). In Bellman-Ford with K stops, relax into a copy `nextDist` so you don't chain multiple hops in one round."
    },
    problems: [
      {
        id: "network-delay-time",
        title: "Network Delay Time",
        difficulty: "Medium",
        tags: ["dijkstra", "shortest-path", "heap"],
        summary: "Given directed weighted edges [u, v, w] over n nodes, return the minimum time for a signal from node k to reach all n nodes, or -1 if impossible.",
        coreIdea: "Run Dijkstra from `k` using a min-heap of `{dist, node}`. The answer is `max(dist[1..n])`, or `-1` if any node is unreachable.",
        time: "O((V + E) log V)",
        space: "O(V + E)",
        followUp: "For point-to-point routing on a 10M-node road network, use Bidirectional Dijkstra or Contraction Hierarchies for sub-millisecond queries.",
      },
      {
        id: "cheapest-flights-k-stops",
        title: "Cheapest Flights Within K Stops",
        difficulty: "Medium",
        tags: ["bellman-ford", "shortest-path", "dp"],
        summary: "Given n cities and weighted flights [from, to, price], find the cheapest price from src to dst with at most k stops (k + 1 edges), or -1.",
        coreIdea: "Run Bellman-Ford for exactly `k + 1` iterations. In each iteration, relax all edges using a snapshot `prevDist` into `currDist` so paths grow by at most 1 edge per round.",
        time: "O(K · E)",
        space: "O(V)",
        followUp: "In a real flight search engine with time-dependent schedules and layover constraints, model flights as a Time-Expanded Graph and run multi-criteria Dijkstra (Pareto-optimal cost vs time).",
      },
      {
        id: "accounts-merge",
        title: "Accounts Merge",
        difficulty: "Medium",
        tags: ["union-find", "dsu", "graph"],
        summary: "Merge user accounts that share at least one common email, returning each merged account with its name followed by sorted unique emails.",
        coreIdea: "Map each email to its first-seen account index. When an email reappears, `dsu.unite(i, emailToIdx[email])`. Group all unique emails by `dsu.find(owner)` and sort.",
        time: "O(NK log(NK))",
        space: "O(NK)",
        followUp: "At 1B-user scale offline, run distributed Connected Components in Spark/MapReduce using the Hash-to-Min / Cracker algorithm.",
      },
      {
        id: "swim-in-rising-water",
        title: "Swim in Rising Water",
        difficulty: "Hard",
        tags: ["dijkstra", "minimax", "union-find"],
        summary: "In an n x n elevation grid, at time t you can swim through cells with elevation <= t. Return the least time to reach (n-1, n-1) from (0, 0).",
        coreIdea: "Minimax path problem: run Dijkstra with priority `max(currTime, grid[nr][nc])`. The first time `(n-1, n-1)` is popped gives the exact minimum bottleneck elevation.",
        time: "O(N² log N)",
        space: "O(N²)",
        followUp: "Alternatively, solve via DSU: sort all cells by elevation ascending, activate them one-by-one, union with active neighbors, and stop when `find(0) == find(n*n - 1)`.",
      },
      {
        id: "min-cost-connect-points",
        title: "Min Cost to Connect All Points",
        difficulty: "Medium",
        tags: ["mst", "prim", "dsu"],
        summary: "Given n 2D points, return the minimum Manhattan-distance cost to connect all points into a single connected network (MST).",
        coreIdea: "Since the graph is complete (N² edges), Prim's algorithm without a heap runs in optimal O(N²) time and O(N) space—beating Kruskal's O(N² log N) sorting overhead.",
        time: "O(N²)",
        space: "O(N)",
        followUp: "For N = 10⁵ points in 2D, O(N²) is too slow. Use the Manhattan MST reduction (only 8 octant nearest neighbors per point -> O(N) candidate edges) + Kruskal's in O(N log N).",
      }
    ]
  },

  // -----------------------------------------------------------------------
  // 7. TREES, LCA & TRIES (SEARCH & INDEXING)
  // -----------------------------------------------------------------------
  {
    id: "trees-lca-tries",
    badge: "TR",
    name: "Trees, LCA & Tries (Search & Indexing)",
    shortName: "Trees & Tries",
    coreIdea: "Separate what a tree node returns to its parent (single-branch gain / found target) from what it updates globally (split path). For prefix search and multi-word matching, index keys in a Trie and prune dead branches.",
    signals: [
      "Path sum, diameter, LCA, or tree serialization -> post-order / pre-order DFS.",
      "Multi-word grid search, prefix lookup, or ranked autocomplete -> Trie + DFS / Top-K cache."
    ],
    complexity: {
      time: "Tree DFS: O(N). Trie lookup/insert: O(L).",
      space: "O(H) recursion stack for trees; O(Σ|word| · Σ) for Trie.",
      pitfalls: "Initialize global max to `INT_MIN` for negative node values. In Word Search II, clear `node->word` on match and prune empty Trie branches to avoid TLE."
    },
    problems: [
      {
        id: "serialize-deserialize-binary-tree",
        title: "Serialize and Deserialize Binary Tree",
        difficulty: "Hard",
        tags: ["tree", "dfs", "design"],
        summary: "Design an algorithm to serialize a binary tree into a string and deserialize that string back into the exact original tree.",
        coreIdea: "Preorder DFS with explicit `#` null markers uniquely encodes any binary tree. Deserialize by consuming tokens sequentially from a stream/iterator.",
        time: "O(N)",
        space: "O(N)",
        followUp: "For a 100GB tree stored on disk, use streaming varint/protobuf encoding with child-bitmasks rather than space-delimited ASCII strings.",
      },
      {
        id: "binary-tree-max-path-sum",
        title: "Binary Tree Maximum Path Sum",
        difficulty: "Hard",
        tags: ["tree", "post-order-dfs", "dp"],
        summary: "Return the maximum path sum of any non-empty path in a binary tree (a path may start and end at any node).",
        coreIdea: "Post-order DFS: clamp child gains to `0` (`max(0, dfs(child))`). Update `best = max(best, val + left + right)` for paths turning at `node`, and return `val + max(left, right)` upward.",
        time: "O(N)",
        space: "O(H)",
        followUp: "To prevent stack overflow on a skewed 10⁶-node tree, convert to iterative post-order DFS using an explicit stack and a hash map of computed child gains.",
      },
      {
        id: "lca-binary-tree",
        title: "Lowest Common Ancestor of a Binary Tree",
        difficulty: "Medium",
        tags: ["tree", "lca", "dfs"],
        summary: "Given a binary tree and two nodes p and q, find their lowest common ancestor (LCA).",
        coreIdea: "Post-order DFS: if `root` is null, `p`, or `q`, return `root`. Recurse left and right; if both return non-null, `root` is the LCA. Otherwise propagate the non-null child.",
        time: "O(N)",
        space: "O(H)",
        followUp: "If you must answer 10⁶ LCA queries on a static tree, preprocess Binary Lifting (`up[u][k]`) in O(N log N) to answer each query in O(log N) (or Euler Tour + RMQ for O(1)).",
      },
      {
        id: "word-search-ii",
        title: "Word Search II",
        difficulty: "Hard",
        tags: ["trie", "backtracking", "matrix"],
        summary: "Given an m x n character board and a list of words, return all words that can be formed by sequentially adjacent cells.",
        coreIdea: "Index all `words` in a Trie so a single DFS per cell searches all words simultaneously. Clear `node->word` on match to deduplicate, and prune empty Trie branches.",
        time: "O(M · N · 3^L)",
        space: "O(Σ|word|)",
        followUp: "For a 10M-word read-only dictionary serving 10k QPS, compress the Trie into a Double-Array Trie or DAWG for cache-line locality and 10x lower RAM.",
      },
      {
        id: "design-search-autocomplete",
        title: "Design Search Autocomplete System",
        difficulty: "Hard",
        tags: ["trie", "design", "top-k"],
        summary: "Design a search autocomplete system that returns the top 3 historical hot sentences matching the typed prefix, and saves new sentences when '#' is entered.",
        coreIdea: "Store a Trie where each node caches a map of `sentence -> frequency` (or top-3 hot sentences) for all sentences passing through that prefix. Typing a char advances `currNode` in O(1); `#` inserts/updates along the path.",
        time: "O(1) per char (with cached top-3) or O(K log K)",
        space: "O(N · L²)",
        followUp: "In Google Search Autocomplete, precompute Top-K lists offline via MapReduce, shard the Trie by 2-char prefix across RAM servers, and use exponential decay for trending queries.",
      }
    ]
  },

  // -----------------------------------------------------------------------
  // 8. DYNAMIC PROGRAMMING: STRINGS & INTERVALS
  // -----------------------------------------------------------------------
  {
    id: "dp-strings-intervals",
    badge: "D1",
    name: "Dynamic Programming: Strings & Intervals",
    shortName: "DP: Strings/Int",
    coreIdea: "For two-string alignment/matching, define `dp[i][j]` over prefixes `s[0..i-1]` and `t[0..j-1]` (often space-optimizable to 1D). For interval DP, think about the LAST action inside `(l, r)` so left and right subproblems decouple.",
    signals: [
      "Edit distance, regex/wildcard matching, or counting distinct subsequences -> 2D String DP.",
      "Bursting, merging, or triangulating contiguous ranges -> Interval DP `dp[l][r]`."
    ],
    complexity: {
      time: "String DP: O(M · N). Interval DP: O(N³).",
      space: "O(M · N) or O(min(M, N)) with rolling 1D array.",
      pitfalls: "In Interval DP, iterate by interval length `len` from small to large. In Distinct Subsequences, intermediate counts can overflow 32-bit int (use `unsigned long long`)."
    },
    problems: [
      {
        id: "longest-palindromic-substring",
        title: "Longest Palindromic Substring",
        difficulty: "Medium",
        tags: ["string", "dp", "two-pointers"],
        summary: "Given a string s, return the longest palindromic substring in s.",
        coreIdea: "Every palindrome expands from one of `2N - 1` centers (N chars + N-1 gaps). Expanding outward achieves O(N²) time with O(1) space—strictly better memory than O(N²) table DP.",
        time: "O(N²) (O(N) via Manacher)",
        space: "O(1)",
        followUp: "If N = 10⁶, explain Manacher's algorithm: insert `#` sentinels and reuse mirror palindrome radii within the rightmost known palindrome boundary `[center, right]` for strict O(N).",
      },
      {
        id: "edit-distance",
        title: "Edit Distance",
        difficulty: "Medium",
        tags: ["dp", "string", "rolling-array"],
        summary: "Return the minimum number of insert, delete, or replace operations required to convert word1 into word2.",
        coreIdea: "`dp[i][j]` = min edits for `word1[0..i-1]` -> `word2[0..j-1]`. Match takes `dp[i-1][j-1]`; mismatch takes `1 + min(insert, delete, replace)`. Compress to 1D rolling array.",
        time: "O(M · N)",
        space: "O(min(M, N))",
        followUp: "To reconstruct the exact edit script in O(min(M, N)) space (used in `git diff` / bioinformatics), apply Hirschberg's divide-and-conquer DP.",
      },
      {
        id: "regular-expression-matching",
        title: "Regular Expression Matching",
        difficulty: "Hard",
        tags: ["dp", "regex", "string"],
        summary: "Implement regular expression matching with support for '.' (any single char) and '*' (zero or more of the preceding element) covering the entire input string.",
        coreIdea: "`dp[i][j]` = whether `s[0..i-1]` matches `p[0..j-1]`. When `p[j-1] == '*'`, either match 0 occurrences (`dp[i][j-2]`) or, if `p[j-2]` matches `s[i-1]`, consume one char (`dp[i-1][j]`).",
        time: "O(M · N)",
        space: "O(M · N)",
        followUp: "Production regex engines like Google's RE2 avoid exponential backtracking (ReDoS) by compiling patterns to an NFA and simulating Thompson's NFA-to-DFA state set in O(M·N) time.",
      },
      {
        id: "distinct-subsequences",
        title: "Distinct Subsequences",
        difficulty: "Hard",
        tags: ["dp", "string", "combinatorics"],
        summary: "Given strings s and t, return the number of distinct subsequences of s which equal t.",
        coreIdea: "1D rolling DP iterating `j` from `n` down to `1`: if `s[i-1] == t[j-1]`, add `dp[j-1]` (using `s[i-1]`) to `dp[j]` (skipping `s[i-1]`). Use `unsigned long long` in C++ to avoid intermediate overflow.",
        time: "O(M · N)",
        space: "O(N)",
        followUp: "If `s` is a huge genome sequence and `t` is short, pre-index character positions in `t` so each char `s[i]` only updates matching `j` indices in reverse order.",
      },
      {
        id: "burst-balloons",
        title: "Burst Balloons",
        difficulty: "Hard",
        tags: ["interval-dp", "dp"],
        summary: "Bursting balloon i earns nums[i-1] * nums[i] * nums[i+1] coins. Return the maximum coins obtainable by bursting all balloons.",
        coreIdea: "Pad `nums` with `1` at both ends. Define `dp[l][r]` = max coins strictly inside `(l, r)`. Pick `k` as the LAST balloon burst in `(l, r)` so its neighbors are guaranteed to be `l` and `r`, decoupling `(l, k)` and `(k, r)`.",
        time: "O(N³)",
        space: "O(N²)",
        followUp: "Explain why picking the FIRST balloon breaks DP: bursting `k` first couples `k-1` and `k+1`, destroying subproblem independence.",
      }
    ]
  },

  // -----------------------------------------------------------------------
  // 9. DYNAMIC PROGRAMMING: STATE & OPTIMIZATION
  // -----------------------------------------------------------------------
  {
    id: "dp-state-optimization",
    badge: "D2",
    name: "Dynamic Programming: State & Optimization",
    shortName: "DP: State/Opt",
    coreIdea: "Model finite state machines (buy/sell transactions, rob/skip tree nodes), optimize 0/1 & unbounded knapsack to 1D arrays, and accelerate sequence DP to O(N log N) via patience sorting / binary search.",
    signals: [
      "At most K transactions -> State-machine DP `buy[t]`, `sell[t]`.",
      "Subset sum / coin change -> 0/1 Knapsack (reverse loop) or Unbounded Knapsack (forward loop).",
      "Tree DP with adjacent-node exclusion -> post-order returning `{rob, skip}`."
    ],
    complexity: {
      time: "O(N log N) for LIS; O(N · K) for Stock IV / Knapsack; O(N) for Tree DP.",
      space: "O(K) or O(Target) via 1D state compression.",
      pitfalls: "In 0/1 Knapsack (Partition Equal Subset Sum), ALWAYS iterate target `s` backwards to avoid reusing the same item twice. In Unbounded Knapsack (Coin Change), iterate forwards."
    },
    problems: [
      {
        id: "longest-increasing-subsequence",
        title: "Longest Increasing Subsequence (O(N log N))",
        difficulty: "Medium",
        tags: ["dp", "binary-search", "patience-sort"],
        summary: "Given an integer array nums, return the length of the longest strictly increasing subsequence.",
        coreIdea: "Maintain `tails[len]` = smallest tail element of an increasing subsequence of length `len + 1`. Binary search (`lower_bound`) each `x` to replace the first tail `>= x`, or append.",
        time: "O(N log N)",
        space: "O(N)",
        followUp: "To reconstruct the actual LIS in O(N log N), store indices in `tails` and record `parent[i] = tails[pos - 1]` whenever `i` is placed at `pos`.",
      },
      {
        id: "best-time-stock-iv",
        title: "Best Time to Buy and Sell Stock IV",
        difficulty: "Hard",
        tags: ["state-machine-dp", "dp"],
        summary: "Given an integer k and an array prices, return the maximum profit achievable with at most k buy-sell transactions (no overlapping holdings).",
        coreIdea: "If `k >= n / 2`, greedily sum all positive diffs. Otherwise maintain `buy[t]` and `sell[t]` for `t = 1..k`: `buy[t] = max(buy[t], sell[t-1] - price)` and `sell[t] = max(sell[t], buy[t] + price)`.",
        time: "O(N · K)",
        space: "O(K)",
        followUp: "Can you solve this in O(N log N) even when K is large? Yes—use Aliens Trick (Lagrangian binary search on a transaction fee λ) or a monotonic stack + max-heap of valley-peak profit intervals.",
      },
      {
        id: "coin-change",
        title: "Coin Change",
        difficulty: "Medium",
        tags: ["unbounded-knapsack", "dp"],
        summary: "Given coin denominations and a target amount, return the fewest number of coins needed to make up that amount, or -1 if impossible.",
        coreIdea: "Unbounded Knapsack DP: `dp[a] = min(dp[a], 1 + dp[a - c])` for each coin `c <= a`. Initialize `dp[0] = 0` and all other entries to `amount + 1`.",
        time: "O(Amount · C)",
        space: "O(Amount)",
        followUp: "If `amount` is 10⁹ and coin denominations are small (<= 100), use residue-class shortest path (Dijkstra modulo `maxCoin`) rather than O(Amount) DP.",
      },
      {
        id: "partition-equal-subset-sum",
        title: "Partition Equal Subset Sum",
        difficulty: "Medium",
        tags: ["0-1-knapsack", "dp", "bitset"],
        summary: "Given a positive integer array nums, return true if you can partition the array into two subsets with equal sum.",
        coreIdea: "If total sum is odd, return false. Otherwise run 0/1 Knapsack for `target = sum / 2`, iterating `s` backwards from `target` down to `x`. (In C++, `std::bitset` makes this 64x faster via `bits |= bits << x`).",
        time: "O(N · Target)",
        space: "O(Target)",
        followUp: "With `std::bitset<10001>`, each transition is a single SIMD-like word shift `bits |= (bits << x)`, reducing runtime by ~64x in C++.",
      },
      {
        id: "house-robber-iii",
        title: "House Robber III",
        difficulty: "Medium",
        tags: ["tree-dp", "post-order-dfs"],
        summary: "Houses are arranged in a binary tree; robbing two directly-linked nodes triggers an alarm. Return the maximum amount you can rob.",
        coreIdea: "Post-order Tree DP returning `{robThis, skipThis}`: `robThis = node->val + left.skip + right.skip`, and `skipThis = max(left.rob, left.skip) + max(right.rob, right.skip)`.",
        time: "O(N)",
        space: "O(H)",
        followUp: "Extend to a general N-ary tree or a DAG with memory constraints: for a tree, sum child states iteratively; for a general graph, this becomes Maximum Weight Independent Set (NP-hard).",
      }
    ]
  },

  // -----------------------------------------------------------------------
  // 10. INTERVALS, LINE SWEEP & GREEDY
  // -----------------------------------------------------------------------
  {
    id: "intervals-sweep-greedy",
    badge: "IV",
    name: "Intervals, Line Sweep & Greedy",
    shortName: "Intervals & Sweep",
    coreIdea: "Sort intervals by start time to merge overlaps or find gaps, or decompose `[start, end)` into boundary events (`+1` at start, `-1` at end) and sweep a sorted map/array to track peak concurrency.",
    signals: [
      "Overlapping meetings, calendar booking concurrency, or common free-time slots.",
      "Online interval updates requiring O(log N) boundary insertion -> ordered `std::map` line sweep.",
      "Two-pass greedy constraint satisfaction (left-to-right + right-to-left)."
    ],
    complexity: {
      time: "O(N log N) for sorting/sweep; O(N) per booking for online map sweep (or O(log Range) with dynamic segment tree).",
      space: "O(N) for events/output.",
      pitfalls: "Tie-breaking at the same timestamp: process END (`-1`) before START (`+1`) for half-open intervals `[start, end)` so back-to-back meetings don't double-count."
    },
    problems: [
      {
        id: "merge-intervals",
        title: "Merge Intervals",
        difficulty: "Medium",
        tags: ["intervals", "sorting", "greedy"],
        summary: "Given an array of intervals [start, end], merge all overlapping intervals and return an array of the non-overlapping intervals.",
        coreIdea: "Sort intervals by `start`. If `res` is empty or `res.back()[1] < iv[0]`, append `iv`; otherwise extend `res.back()[1] = max(res.back()[1], iv[1])`.",
        time: "O(N log N)",
        space: "O(N)",
        followUp: "If intervals arrive as an online stream and you must maintain merged intervals dynamically, store non-overlapping intervals in a balanced BST (`std::map<int, int>`) and merge overlapping neighbors in O(log N) amortized.",
      },
      {
        id: "meeting-rooms-ii",
        title: "Meeting Rooms II",
        difficulty: "Medium",
        tags: ["line-sweep", "heap", "intervals"],
        summary: "Given an array of meeting time intervals [start, end), return the minimum number of conference rooms required.",
        coreIdea: "Line sweep: add `+1` at `start` and `-1` at `end` in a sorted event list (or `std::map`). Sweep chronologically and return the peak active count.",
        time: "O(N log N)",
        space: "O(N)",
        followUp: "To also assign specific room IDs to each meeting, use a min-heap of `(endTime, roomId)` plus a free-room pool.",
      },
      {
        id: "employee-free-time",
        title: "Employee Free Time",
        difficulty: "Hard",
        tags: ["intervals", "line-sweep", "k-way-merge"],
        summary: "Given a list of schedules (each employee's sorted non-overlapping working intervals), return the finite intervals representing common free time for all employees.",
        coreIdea: "Flatten all intervals (or K-way merge with a min-heap), sort by start time, and track `maxEnd`. Whenever `iv.start > maxEnd`, `[maxEnd, iv.start]` is a common free interval.",
        time: "O(N log N) (or O(N log K) with heap)",
        space: "O(N)",
        followUp: "When there are K = 100 employees with millions of intervals each, use a K-way min-heap over the already-sorted employee lists to achieve O(N log K) time and O(K) memory.",
      },
      {
        id: "my-calendar-iii",
        title: "My Calendar III",
        difficulty: "Hard",
        tags: ["line-sweep", "ordered-map", "segment-tree"],
        summary: "Implement `book(startTime, endTime)` which adds an event [startTime, endTime) and returns the maximum k-booking (peak overlap) across all events so far.",
        coreIdea: "Online boundary-count sweep: increment `diff[start]++` and decrement `diff[end]--` in an ordered map, then sweep to compute the running max prefix sum.",
        time: "O(N) per book (O(log Range) with dynamic segment tree)",
        space: "O(N)",
        followUp: "For 10⁵ bookings with timestamps up to 10⁹, replace the O(N) sweep with a Dynamic Lazy-Propagation Segment Tree to answer each `book()` in O(log 10⁹) time.",
      },
      {
        id: "candy",
        title: "Candy",
        difficulty: "Hard",
        tags: ["greedy", "two-pass", "array"],
        summary: "n children stand in a line with ratings. Each child gets at least 1 candy, and children with a higher rating than an adjacent neighbor must get more candies. Return the minimum total candies.",
        coreIdea: "Two-pass greedy: initialize `candies[i] = 1`. Pass 1 (left-to-right): if `ratings[i] > ratings[i-1]`, set `candies[i] = candies[i-1] + 1`. Pass 2 (right-to-left): if `ratings[i] > ratings[i+1]`, set `candies[i] = max(candies[i], candies[i+1] + 1)`.",
        time: "O(N)",
        space: "O(N) (O(1) via slope counting)",
        followUp: "Achieve O(1) extra space by tracking ascending (`up`) and descending (`down`) slope lengths and adjusting the peak height to `max(up, down) + 1`.",
      }
    ]
  }
];
