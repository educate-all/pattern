Map<Character, Integer> freq = new HashMap<>();
int left = 0, best = 0;
for (int right = 0; right < s.length(); right++) {
    char added = s.charAt(right);
    freq.put(added, freq.getOrDefault(added, 0) + 1);
    while (freq.size() > k) {
        char removed = s.charAt(left++);
        int count = freq.get(removed) - 1;
        if (count == 0)
            freq.remove(removed);
        else
            freq.put(removed, count);
    }
    best = Math.max(best, right - left + 1);
}
