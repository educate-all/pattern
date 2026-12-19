List<List<Integer>> graph = new ArrayList<>();
int[] indegree = new int[numNodes];
for (int i = 0; i < numNodes; i++)
    graph.add(new ArrayList<>());
for (int[] edge : edges) {
    graph.get(edge[0]).add(edge[1]);
    indegree[edge[1]]++;
}
Queue<Integer> ready = new ArrayDeque<>();
for (int i = 0; i < numNodes; i++)
    if (indegree[i] == 0)
        ready.offer(i);
while (!ready.isEmpty()) {
    int node = ready.poll();
    for (int next : graph.get(node))
        if (--indegree[next] == 0)
            ready.offer(next);
}
