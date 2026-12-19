import java.util.*;

class Solution {
    public int minimumTime(int n, int[][] relations, int[] time) {
        List<List<Integer>> graph = new ArrayList<>();
        int[] indegree = new int[n];
        int[] finish = new int[n];
        for (int i = 0; i < n; i++)
            graph.add(new ArrayList<>());
        for (int[] e : relations) {
            graph.get(e[0] - 1).add(e[1] - 1);
            indegree[e[1] - 1]++;
        }
        Queue<Integer> q = new ArrayDeque<>();
        for (int i = 0; i < n; i++)
            if (indegree[i] == 0) {
                q.offer(i);
                finish[i] = time[i];
            }
        int answer = 0;
        while (!q.isEmpty()) {
            int u = q.poll();
            answer = Math.max(answer, finish[u]);
            for (int v : graph.get(u)) {
                finish[v] = Math.max(finish[v], finish[u] + time[v]);
                if (--indegree[v] == 0)
                    q.offer(v);
            }
        }
        return answer;
    }
}
