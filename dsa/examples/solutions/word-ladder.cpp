#include <string>
#include <vector>
#include <unordered_set>
using namespace std;

class Solution {
   public:
    int ladderLength(string beginWord, string endWord, vector<string>& wordList) {
        unordered_set<string> dict(wordList.begin(), wordList.end());
        if (!dict.count(endWord))
            return 0;

        unordered_set<string> front = {beginWord}, back = {endWord};
        int steps = 1;
        while (!front.empty() && !back.empty()) {
            if (front.size() > back.size())
                swap(front, back);
            unordered_set<string> nextFront;
            for (string w : front) {
                for (int i = 0; i < (int)w.size(); ++i) {
                    char orig = w[i];
                    for (char c = 'a'; c <= 'z'; ++c) {
                        w[i] = c;
                        if (back.count(w))
                            return steps + 1;
                        if (dict.count(w)) {
                            nextFront.insert(w);
                            dict.erase(w);
                        }
                    }
                    w[i] = orig;
                }
            }
            front = move(nextFront);
            steps++;
        }
        return 0;
    }
};
