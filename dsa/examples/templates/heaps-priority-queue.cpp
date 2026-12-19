// Two-Heap Streaming Median Template (C++ STL)
priority_queue<int> lo;                             // max-heap (smaller half)
priority_queue<int, vector<int>, greater<int>> hi;  // min-heap (larger half)

void addNum(int x) {
    lo.push(x);
    hi.push(lo.top());
    lo.pop();
    if (hi.size() > lo.size()) {
        lo.push(hi.top());
        hi.pop();
    }
}
