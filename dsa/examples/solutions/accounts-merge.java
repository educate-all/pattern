import java.util.*;

class Solution {
    private int find(int[] parent, int x) {
        if (parent[x] != x)
            parent[x] = find(parent, parent[x]);
        return parent[x];
    }
    public List<List<String>> accountsMerge(List<List<String>> accounts) {
        int n = accounts.size();
        int[] parent = new int[n];
        for (int i = 0; i < n; i++)
            parent[i] = i;
        Map<String, Integer> owner = new HashMap<>();
        for (int i = 0; i < n; i++)
            for (int j = 1; j < accounts.get(i).size(); j++) {
                String email = accounts.get(i).get(j);
                if (owner.containsKey(email))
                    parent[find(parent, i)] = find(parent, owner.get(email));
                else
                    owner.put(email, i);
            }
        Map<Integer, TreeSet<String>> groups = new HashMap<>();
        for (String email : owner.keySet())
            groups.computeIfAbsent(find(parent, owner.get(email)), x -> new TreeSet<>()).add(email);
        List<List<String>> result = new ArrayList<>();
        for (Map.Entry<Integer, TreeSet<String>> e : groups.entrySet()) {
            List<String> row = new ArrayList<>();
            row.add(accounts.get(e.getKey()).get(0));
            row.addAll(e.getValue());
            result.add(row);
        }
        return result;
    }
}
