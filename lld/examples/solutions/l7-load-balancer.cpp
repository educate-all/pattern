#include <bits/stdc++.h>
using namespace std;
struct Backend {
    string id;
    int weight;
    atomic<int> inflight{0};
    atomic<bool> healthy{true};
    Backend(string i, int w) : id(move(i)), weight(w) {
    }
};
class L7LoadBalancer {
    vector<shared_ptr<Backend>> nodes;
    mutable shared_mutex lock;
    mt19937 rng{random_device{}()};

   public:
    void registerNode(shared_ptr<Backend> n) {
        unique_lock<shared_mutex> g(lock);
        nodes.push_back(move(n));
    }
    void setHealthy(const string& id, bool healthy) {
        unique_lock<shared_mutex> g(lock);
        for (auto& n : nodes)
            if (n->id == id)
                n->healthy = healthy;
    }
    shared_ptr<Backend> route() {
        vector<shared_ptr<Backend>> live;
        {
            shared_lock<shared_mutex> g(lock);
            for (auto& n : nodes)
                if (n->healthy)
                    live.push_back(n);
        }
        if (live.empty())
            throw runtime_error("no healthy backends");
        if (live.size() == 1) {
            ++live[0]->inflight;
            return live[0];
        }
        uniform_int_distribution<size_t> d(0, live.size() - 1);
        auto a = live[d(rng)], b = live[d(rng)];
        auto chosen = a->inflight <= b->inflight ? a : b;
        ++chosen->inflight;
        return chosen;
    }
    void release(const shared_ptr<Backend>& n) {
        if (n && n->inflight > 0)
            --n->inflight;
    }
};
