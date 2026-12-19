import java.util.*;

class Solution {
    public String alienOrder(String[] words) {
        Map<Character, Set<Character>> graph = new HashMap<>();
        Map<Character, Integer> indegree = new HashMap<>();
        for (String word : words)
            for (char c : word.toCharArray()) {
                graph.putIfAbsent(c, new HashSet<>());
                indegree.putIfAbsent(c, 0);
            }
        for (int i = 0; i + 1 < words.length; i++) {
            String a = words[i], b = words[i + 1];
            int len = Math.min(a.length(), b.length());
            if (a.length() > b.length() && a.startsWith(b))
                return "";
            for (int j = 0; j < len; j++)
                if (a.charAt(j) != b.charAt(j)) {
                    if (graph.get(a.charAt(j)).add(b.charAt(j)))
                        indegree.put(b.charAt(j), indegree.get(b.charAt(j)) + 1);
                    break;
                }
        }
        Queue<Character> q = new ArrayDeque<>();
        for (char c : indegree.keySet())
            if (indegree.get(c) == 0)
                q.offer(c);
        StringBuilder order = new StringBuilder();
        while (!q.isEmpty()) {
            char u = q.poll();
            order.append(u);
            for (char v : graph.get(u))
                if (indegree.merge(v, -1, Integer::sum) == 0)
                    q.offer(v);
        }
        return order.length() == indegree.size() ? order.toString() : "";
    }
}
