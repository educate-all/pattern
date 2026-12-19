int find(int[] parent, int x) {
    if (parent[x] != x)
        parent[x] = find(parent, parent[x]);
    return parent[x];
}
void union(int[] parent, int[] size, int a, int b) {
    int rootA = find(parent, a), rootB = find(parent, b);
    if (rootA == rootB)
        return;
    if (size[rootA] < size[rootB]) {
        int temp = rootA;
        rootA = rootB;
        rootB = temp;
    }
    parent[rootB] = rootA;
    size[rootA] += size[rootB];
}
