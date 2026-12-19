import java.util.*;

class MedianFinder {
    private PriorityQueue<Integer> lower = new PriorityQueue<>(Collections.reverseOrder());
    private PriorityQueue<Integer> upper = new PriorityQueue<>();
    public void addNum(int num) {
        lower.offer(num);
        upper.offer(lower.poll());
        if (upper.size() > lower.size())
            lower.offer(upper.poll());
    }
    public double findMedian() {
        return lower.size() > upper.size() ? lower.peek()
                                           : ((long) lower.peek() + upper.peek()) / 2.0;
    }
}
