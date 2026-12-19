#include <vector>
#include <stack>
#include <algorithm>
using namespace std;

class Solution {
   public:
    int maximalRectangle(vector<vector<char>>& matrix) {
        if (matrix.empty())
            return 0;
        int cols = matrix[0].size(), best = 0;
        vector<int> h(cols, 0);

        for (const auto& row : matrix) {
            for (int c = 0; c < cols; ++c)
                h[c] = (row[c] == '1') ? h[c] + 1 : 0;

            stack<int> st;
            for (int i = 0; i <= cols; ++i) {
                int cur = (i == cols) ? 0 : h[i];
                while (!st.empty() && h[st.top()] > cur) {
                    int height = h[st.top()];
                    st.pop();
                    int width = st.empty() ? i : (i - st.top() - 1);
                    best = max(best, height * width);
                }
                st.push(i);
            }
        }
        return best;
    }
};
