TreeMap<Integer, Integer> delta = new TreeMap<>();
for (int[] interval : intervals) {
    delta.merge(interval[0], 1, Integer::sum);
    delta.merge(interval[1], -1, Integer::sum);
}
int active = 0, maximum = 0;
for (int change : delta.values()) {
    active += change;
    maximum = Math.max(maximum, active);
}
