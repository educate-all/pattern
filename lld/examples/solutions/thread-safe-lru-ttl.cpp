#include <bits/stdc++.h>
using namespace std;
template <class K, class V>
class LruTtl {
    struct Entry {
        V value;
        chrono::steady_clock::time_point expiry;
        typename list<K>::iterator pos;
    };
    size_t capacity;
    list<K> lru;
    unordered_map<K, Entry> entries;
    mutex lock;

   public:
    explicit LruTtl(size_t cap) : capacity(cap) {
        if (!cap)
            throw invalid_argument("capacity must be positive");
    }
    optional<V> get(const K& key) {
        lock_guard<mutex> g(lock);
        auto i = entries.find(key);
        if (i == entries.end())
            return nullopt;
        if (i->second.expiry <= chrono::steady_clock::now()) {
            lru.erase(i->second.pos);
            entries.erase(i);
            return nullopt;
        }
        lru.splice(lru.begin(), lru, i->second.pos);
        return i->second.value;
    }
    void put(const K& key, V value, chrono::milliseconds ttl) {
        lock_guard<mutex> g(lock);
        auto expiry = chrono::steady_clock::now() + ttl;
        auto i = entries.find(key);
        if (i != entries.end()) {
            i->second.value = move(value);
            i->second.expiry = expiry;
            lru.splice(lru.begin(), lru, i->second.pos);
            return;
        }
        if (entries.size() == capacity) {
            entries.erase(lru.back());
            lru.pop_back();
        }
        lru.push_front(key);
        entries.emplace(key, Entry{move(value), expiry, lru.begin()});
    }
};
