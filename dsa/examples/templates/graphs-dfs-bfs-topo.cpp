// Reusable Kahn's Topological Sort Template (C++ STL)
vector<int> kahnTopo(int n, const vector<vector<int>>& adj, vector<int>& indeg) {
    queue<int> q;
    for (int i = 0; i < n; ++i)
        if (indeg[i] == 0)
            q.push(i);
    vector<int> order;
    while (!q.empty()) {
        int u = q.front();
        q.pop();
        order.push_back(u);
        for (int v : adj[u])
            if (--indeg[v] == 0)
                q.push(v);
    }
    return (int)order.size() == n ? order : vector<int>{};
}
