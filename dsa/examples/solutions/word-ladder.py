from typing import List


class Solution:
    def ladderLength(self, beginWord: str, endWord: str, wordList: List[str]) -> int:
        word_set = set(wordList)
        if endWord not in word_set:
            return 0
        front, back = {beginWord}, {endWord}
        steps = 1
        while front and back:
            if len(front) > len(back):
                front, back = back, front
            next_front = set()
            for w in front:
                for i in range(len(w)):
                    for c in 'abcdefghijklmnopqrstuvwxyz':
                        nw = w[:i] + c + w[i + 1 :]
                        if nw in back:
                            return steps + 1
                        if nw in word_set:
                            next_front.add(nw)
                            word_set.remove(nw)
            front = next_front
            steps += 1
        return 0
