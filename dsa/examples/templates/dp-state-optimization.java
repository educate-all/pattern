boolean[] possible = new boolean[target + 1];
possible[0] = true;
for (int value : values)
    for (int sum = target; sum >= value; sum--)
        possible[sum] |= possible[sum - value];
return possible[target];
