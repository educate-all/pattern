#include <bits/stdc++.h>
using namespace std;
struct Message {
    uint64_t offset;
    string payload;
};
class TopicLog {
    vector<Message> log;
    mutex lock;
    condition_variable changed;

   public:
    uint64_t append(string payload) {
        lock_guard<mutex> g(lock);
        auto id = log.size();
        log.push_back({id, move(payload)});
        changed.notify_all();
        return id;
    }
    Message await(uint64_t offset) {
        unique_lock<mutex> g(lock);
        changed.wait(g, [&] { return offset < log.size(); });
        return log[offset];
    }
};
class PubSub {
    unordered_map<string, shared_ptr<TopicLog>> topics;
    mutex lock;
    shared_ptr<TopicLog> topic(const string& name) {
        lock_guard<mutex> g(lock);
        auto& p = topics[name];
        if (!p)
            p = make_shared<TopicLog>();
        return p;
    }

   public:
    uint64_t publish(const string& name, string payload) {
        return topic(name)->append(move(payload));
    }
    void subscribe(const string& name, function<void(const Message&)> handler) {
        auto log = topic(name);
        thread([log, handler = move(handler)] {
            uint64_t offset = 0;
            for (;;) {
                auto m = log->await(offset++);
                handler(m);
            }
        }).detach();
    }
};
