import java.util.*;

class Solution {
    public int[] findOrder(int numCourses, int[][] prerequisites) {
        List<List<Integer>> graph = new ArrayList<>();
        int[] indegree = new int[numCourses];
        for (int i = 0; i < numCourses; i++)
            graph.add(new ArrayList<>());
        for (int[] p : prerequisites) {
            graph.get(p[1]).add(p[0]);
            indegree[p[0]]++;
        }
        Queue<Integer> q = new ArrayDeque<>();
        for (int i = 0; i < numCourses; i++)
            if (indegree[i] == 0)
                q.offer(i);
        int[] order = new int[numCourses];
        int size = 0;
        while (!q.isEmpty()) {
            int u = q.poll();
            order[size++] = u;
            for (int v : graph.get(u))
                if (--indegree[v] == 0)
                    q.offer(v);
        }
        return size == numCourses ? order : new int[0];
    }
}
