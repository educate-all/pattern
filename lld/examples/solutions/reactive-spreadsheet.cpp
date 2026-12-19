#include <bits/stdc++.h>
using namespace std;
struct Cell {
    string raw;
    double value = 0;
};
class Spreadsheet {
    unordered_map<string, Cell> cells;
    unordered_map<string, unordered_set<string>> dependents;
    vector<pair<string, string>> undo, redo;
    recursive_mutex lock;
    vector<string> refs(const string& s) {
        regex re("[A-Z]+[0-9]+");
        vector<string> out;
        for (sregex_iterator i(s.begin(), s.end(), re), end; i != end; ++i)
            out.push_back(i->str());
        return out;
    }
    bool reaches(const string& from, const string& to, unordered_set<string>& seen) {
        if (from == to)
            return true;
        if (!seen.insert(from).second)
            return false;
        for (auto& n : dependents[from])
            if (reaches(n, to, seen))
                return true;
        return false;
    }
    void apply(const string& id, const string& raw) {
        auto rs = refs(raw);
        for (auto& r : rs) {
            unordered_set<string> seen;
            if (r == id || reaches(id, r, seen))
                throw logic_error("formula cycle");
        }
        for (auto& [_, ds] : dependents)
            ds.erase(id);
        cells[id].raw = raw;
        for (auto& r : rs)
            dependents[r].insert(id);
        recompute(id);
    }
    void recompute(const string& id) {
        auto& c = cells[id];
        c.value = rawValue(c.raw);
        for (auto& d : dependents[id])
            recompute(d);
    }
    double rawValue(const string& s) {
        if (s.empty())
            return 0;
        if (s[0] != '=')
            return stod(s);
        double total = 0;
        stringstream terms(s.substr(1));
        string term;
        while (getline(terms, term, '+')) {
            term.erase(remove_if(term.begin(), term.end(), ::isspace), term.end());
            try {
                total += stod(term);
            } catch (...) {
                if (cells.count(term))
                    total += cells[term].value;
            }
        }
        return total;
    }

   public:
    void setCell(const string& id, const string& raw) {
        lock_guard<recursive_mutex> g(lock);
        string old = cells[id].raw;
        apply(id, raw);
        undo.push_back({id, old});
        redo.clear();
    }
    void undoOne() {
        lock_guard<recursive_mutex> g(lock);
        if (undo.empty())
            return;
        auto c = undo.back();
        undo.pop_back();
        string current = cells[c.first].raw;
        apply(c.first, c.second);
        redo.push_back({c.first, current});
    }
    void redoOne() {
        lock_guard<recursive_mutex> g(lock);
        if (redo.empty())
            return;
        auto c = redo.back();
        redo.pop_back();
        string current = cells[c.first].raw;
        apply(c.first, c.second);
        undo.push_back({c.first, current});
    }
    double getValue(const string& id) {
        lock_guard<recursive_mutex> g(lock);
        return cells[id].value;
    }
};
