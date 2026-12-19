class Solution {
    public String longestPalindrome(String s) {
        int start = 0, best = 0;
        for (int i = 0; i < s.length(); i++) {
            int a = expand(s, i, i), b = expand(s, i, i + 1), len = Math.max(a, b);
            if (len > best) {
                best = len;
                start = i - (len - 1) / 2;
            }
        }
        return s.substring(start, start + best);
    }
    private int expand(String s, int l, int r) {
        while (l >= 0 && r < s.length() && s.charAt(l) == s.charAt(r)) {
            l--;
            r++;
        }
        return r - l - 1;
    }
}
