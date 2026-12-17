import { PatternMeta } from '../types';

export const PATTERN_META: PatternMeta[] = [
  {
    name: 'Boyer-Moore Voting',
    whenToUse:
      'Use when finding elements that appear more than n/2 or n/3 times in an array without extra hash map space. Maintain candidate(s) and counter(s), cancel out non-matching pairs, and always run a second verification pass.',
    typicalComplexity: 'Time: O(N), Space: O(1)',
    keySignals: 'Majority element (> n/k frequency), O(1) space constraint',
    templateIdea: 'if (count === 0) candidate = x; count += (x === candidate ? 1 : -1);',
  },
  {
    name: "Kadane's Algorithm",
    whenToUse:
      'Use for maximum/minimum contiguous subarray sum or product in 1D arrays. Track the best subarray ending at the current index and reset when extending hurts the objective (or track both max and min for products with negatives).',
    typicalComplexity: 'Time: O(N), Space: O(1)',
    keySignals: 'Contiguous subarray, maximum sum/product, circular or single-pass DP',
    templateIdea: 'cur = Math.max(x, cur + x); best = Math.max(best, cur);',
  },
  {
    name: 'Two Pointers',
    whenToUse:
      'Use on sorted arrays, partitioning (Dutch National Flag), or trapping/merging problems where two indices move monotonically inward or forward. Eliminates nested loops by exploiting order or monotonicity.',
    typicalComplexity: 'Time: O(N) or O(N log N) if sorting needed, Space: O(1)',
    keySignals: 'Sorted array, pair/triplet sum, in-place partitioning, merging sorted arrays',
    templateIdea: 'while (l < r) { if (cond) l++; else r--; }',
  },
  {
    name: 'Merge Sort / Divide & Conquer',
    whenToUse:
      'Use when counting cross-half pairs (like inversions or reverse pairs) or sorting linked lists in O(N log N) without random access. Split in half, solve recursively, and count/merge while both halves are sorted.',
    typicalComplexity: 'Time: O(N log N), Space: O(N) for arrays / O(log N) for LL',
    keySignals: 'i < j with a[i] > a[j], O(N log N) linked list sort',
    templateIdea: 'mid = split(); left = sort(l, mid); right = sort(mid+1, r); countAndMerge();',
  },
  {
    name: 'Hashing / Prefix Sum',
    whenToUse:
      'Use for subarray sum/XOR equals K, O(1) complement lookups (Two Sum), or sequence membership (Longest Consecutive). Store earliest or frequency of prefix states in a HashMap to turn O(N^2) subarray checks into O(N).',
    typicalComplexity: 'Time: O(N), Space: O(N)',
    keySignals: 'Subarray sum/XOR = K (with negatives), pair target, O(1) lookup',
    templateIdea: 'prefix += x; ans += map.get(prefix - k) ?? 0; map.set(prefix, ...);',
  },
  {
    name: 'Binary Search',
    whenToUse:
      'Use whenever the search space is sorted or exhibits half-sorted/monotonic properties (rotated arrays, 2D sorted matrix, local peak). Carefully define closed [lo, hi] vs half-open bounds and verify loop termination.',
    typicalComplexity: 'Time: O(log N), Space: O(1)',
    keySignals: 'Sorted / rotated array, O(log N) requirement, peak finding',
    templateIdea: 'while (lo <= hi) { mid = lo + ((hi - lo) >> 1); ... }',
  },
  {
    name: 'Binary Search on Answer',
    whenToUse:
      'Use when asked to minimize the maximum or maximize the minimum of a monotonic feasibility predicate f(x). Define search bounds [minPossible, maxPossible] and check feasibility in O(N) per mid.',
    typicalComplexity: 'Time: O(N log(Range)), Space: O(1)',
    keySignals: 'Min-of-max, max-of-min, Koko bananas, cows, roots, medians',
    templateIdea: 'if (canDo(mid)) { ans = mid; hi = mid - 1; } else lo = mid + 1;',
  },
  {
    name: 'Sliding Window',
    whenToUse:
      'Use for contiguous subarrays/substrings optimizing length or count under a monotonic constraint (e.g., at most K distinct, no repeats). For exact K with non-negative elements, compute atMost(K) - atMost(K - 1).',
    typicalComplexity: 'Time: O(N), Space: O(K) or O(alphabet)',
    keySignals: 'Longest/shortest/count substring or subarray with window constraint',
    templateIdea: 'for (r = 0; r < n; r++) { add(r); while (!valid) remove(l++); ans = max(ans, r - l + 1); }',
  },
  {
    name: 'Backtracking',
    whenToUse:
      'Use to generate all combinations, permutations, subsets, or constraint-satisfying boards (N-Queens, Sudoku). Sort inputs first when skipping duplicates, and undo state changes cleanly after recursion.',
    typicalComplexity: 'Time: O(2^N) or O(N!), Space: O(N) recursion stack',
    keySignals: 'All subsets/combinations/partitions, board placement constraints',
    templateIdea: 'choose(i); backtrack(i + 1); unchoose(i);',
  },
  {
    name: 'Fast & Slow Pointers',
    whenToUse:
      'Use on linked lists (or implicit functional graphs) to find the middle node, detect cycles, locate cycle entry, or check palindromes in O(1) space. Move slow by 1 and fast by 2.',
    typicalComplexity: 'Time: O(N), Space: O(1)',
    keySignals: 'Middle of LL, cycle detection, Nth from end (fixed gap), O(1) space',
    templateIdea: 'while (fast && fast.next) { slow = slow.next; fast = fast.next.next; }',
  },
  {
    name: 'Linked List Reversal',
    whenToUse:
      'Use whenever reversing a full list, second half (palindrome check), or k-sized groups. Maintain prev, curr, next pointers carefully and use a dummy head to simplify edge cases.',
    typicalComplexity: 'Time: O(N), Space: O(1)',
    keySignals: 'Reverse LL, k-group reversal, palindrome check',
    templateIdea: 'next = curr.next; curr.next = prev; prev = curr; curr = next;',
  },
  {
    name: 'Linked List Manipulation',
    whenToUse:
      'Use for merging, adding, rotating, cloning with random pointers, or flattening multi-level linked lists. A dummy sentinel node eliminates head-pointer special cases.',
    typicalComplexity: 'Time: O(N), Space: O(1)',
    keySignals: 'Merge lists, dummy node, pointer rewiring, deep clone',
    templateIdea: 'dummy = new Node(0); tail = dummy; ... return dummy.next;',
  },
  {
    name: 'Monotonic Stack',
    whenToUse:
      'Use when each element needs its Next/Previous Greater or Smaller element, or contribution across all subarrays (Histogram, Sum of Subarray Minimums). Store indices in a strictly increasing or decreasing stack.',
    typicalComplexity: 'Time: O(N), Space: O(N)',
    keySignals: 'Next greater/smaller, histogram area, subarray min/max sum',
    templateIdea: 'while (st.length && a[st.at(-1)] <= a[i]) st.pop();',
  },
  {
    name: 'Monotonic Queue / Deque',
    whenToUse:
      'Use to query the minimum or maximum over a fixed-size sliding window in O(1) amortized time. Pop stale indices from the front and dominated values from the back.',
    typicalComplexity: 'Time: O(N), Space: O(K)',
    keySignals: 'Sliding window max/min, bounded-window DP optimization',
    templateIdea: 'popFrontIfOutOfWindow(); while (back <= cur) popBack(); pushBack(i);',
  },
  {
    name: 'Stack Simulation',
    whenToUse:
      'Use when adjacent elements cancel out, collide, or nest recursively (like asteroids, balanced parentheses, or expression evaluation). Process sequentially against the stack top.',
    typicalComplexity: 'Time: O(N), Space: O(N)',
    keySignals: 'Adjacent collisions, cancellations, nested expressions',
    templateIdea: 'while (canCollide(st.at(-1), cur)) resolve();',
  },
  {
    name: 'Design / Data Structure',
    whenToUse:
      'Use for custom O(1) data structures combining HashMaps with Doubly Linked Lists or auxiliary stacks (LRU, LFU, MinStack). Identify exact operations that must run in O(1).',
    typicalComplexity: 'Time: O(1) per operation, Space: O(Capacity)',
    keySignals: 'LRU/LFU Cache, O(1) get/put/getMin',
    templateIdea: 'HashMap<Key, Node> + DoublyLinkedList (or frequency bucket lists)',
  },
  {
    name: 'Greedy',
    whenToUse:
      'Use when local optimal choices lead to a global optimum (reachability jumps, two-pass neighbor constraints). Prove the exchange argument or track furthest reachable boundary.',
    typicalComplexity: 'Time: O(N), Space: O(1)',
    keySignals: 'Furthest reach, min jumps, neighbor rating constraints',
    templateIdea: 'farthest = Math.max(farthest, i + nums[i]);',
  },
  {
    name: 'Intervals & Scheduling',
    whenToUse:
      'Use for overlapping intervals, meeting rooms, platforms, or deadline scheduling. Sort by start time (for merging/sweeping) or end time (for maximum non-overlapping activities).',
    typicalComplexity: 'Time: O(N log N), Space: O(1) or O(N)',
    keySignals: 'Meetings, intervals, railway platforms, deadlines & profits',
    templateIdea: 'intervals.sort((a, b) => a[1] - b[1]); // greedy by earliest end',
  },
  {
    name: 'Heap / Priority Queue',
    whenToUse:
      'Use when repeatedly extracting the min/max or maintaining the top-K elements in a stream. Use a min-heap of size K to find the Kth largest element in O(N log K).',
    typicalComplexity: 'Time: O(N log K), Space: O(K)',
    keySignals: 'Kth largest/smallest, top-K, merge K sorted, priority scheduling',
    templateIdea: 'minHeap.push(x); if (minHeap.size() > k) minHeap.pop();',
  },
  {
    name: 'Two Heaps',
    whenToUse:
      'Use to maintain a running median or partition a stream into lower and upper halves. Keep a max-heap for the smaller half and a min-heap for the larger half balanced within size 1.',
    typicalComplexity: 'Time: O(log N) insert, O(1) median, Space: O(N)',
    keySignals: 'Median from data stream, sliding window median',
    templateIdea: 'maxLow.push(x); minHigh.push(maxLow.pop()); rebalance();',
  },
  {
    name: 'Tree BFS',
    whenToUse:
      'Use for level-by-level traversal, right/left/top/vertical views, tree width, or burning/distance-K from a node (after building parent pointers). Track queue size per level.',
    typicalComplexity: 'Time: O(N), Space: O(N)',
    keySignals: 'Level order, views, width, distance K, burn tree, serialize',
    templateIdea: 'sz = q.length; for (i=0..sz-1) { node = q.shift(); pushChildren(); }',
  },
  {
    name: 'Tree DFS',
    whenToUse:
      'Use for recursive tree properties like height, diameter, max path sum, LCA, boundary traversal, and tree reconstruction from traversals. Distinguish return value to parent vs global answer update.',
    typicalComplexity: 'Time: O(N), Space: O(H) recursion stack',
    keySignals: 'Diameter, max path sum, LCA, root-to-leaf, construct from preorder+inorder',
    templateIdea: 'L = dfs(node.left); R = dfs(node.right); ans = max(ans, combine(L, R));',
  },
  {
    name: 'Morris Traversal',
    whenToUse:
      'Use when you need O(1) auxiliary space (no recursion, no stack) for inorder/preorder tree traversal. Temporarily thread the inorder predecessor right pointer to current node and restore it.',
    typicalComplexity: 'Time: O(N), Space: O(1)',
    keySignals: 'O(1) space tree traversal, threaded binary tree',
    templateIdea: 'find predecessor; if (!pred.right) { pred.right = cur; cur = cur.left; }',
  },
  {
    name: 'BST Property',
    whenToUse:
      'Use left < root < right ordering and sorted inorder traversal for BST search, insert, delete, validation (min/max bounds), Kth smallest, LCA, and recovery.',
    typicalComplexity: 'Time: O(H) or O(N), Space: O(H)',
    keySignals: 'Validate BST, Kth smallest, LCA in BST, recover/largest BST',
    templateIdea: 'validate(node, minVal, maxVal); // or inorder yields sorted sequence',
  },
  {
    name: 'Grid BFS / DFS',
    whenToUse:
      'Use on 2D matrices for connected components (islands), multi-source shortest distance (Rotten Oranges, 01 Matrix), or boundary flood-fill. Mark visited immediately upon enqueuing.',
    typicalComplexity: 'Time: O(R * C), Space: O(R * C)',
    keySignals: '2D grid, 4-directional movement, multi-source BFS, islands',
    templateIdea: 'for ([dr, dc] of dirs) if (inBounds && !vis) { vis = 1; q.push([nr, nc]); }',
  },
  {
    name: 'Graph BFS / DFS',
    whenToUse:
      'Use for connectivity, cycle detection (parent check in undirected, 3-color/path-vis in directed), bipartite 2-coloring, and shortest transformation sequences (Word Ladder).',
    typicalComplexity: 'Time: O(V + E), Space: O(V + E)',
    keySignals: 'Cycle detection, 2-coloring bipartite, unweighted transformation BFS',
    templateIdea: 'color[u] = 1; for (v of adj[u]) ...; color[u] = 2;',
  },
  {
    name: 'Topological Sort',
    whenToUse:
      "Use on Directed Acyclic Graphs (DAGs) for dependency ordering, course prerequisites, Alien Dictionary, or DAG shortest paths. Kahn's BFS uses in-degrees and naturally detects cycles.",
    typicalComplexity: 'Time: O(V + E), Space: O(V + E)',
    keySignals: 'Prerequisites, build order, DAG DP/shortest path, cycle in directed graph',
    templateIdea: 'push all indeg==0 to queue; pop u, decrement indeg[v], push if 0;',
  },
  {
    name: 'Strongly Connected Components',
    whenToUse:
      "Use Kosaraju's or Tarjan's algorithm to decompose a directed graph into maximal mutually reachable components. Sort by finish time, reverse edges, and DFS in reverse finish order.",
    typicalComplexity: 'Time: O(V + E), Space: O(V + E)',
    keySignals: 'Mutually reachable vertices, SCC count, graph condensation',
    templateIdea: 'dfs1(order by tout); transpose graph; dfs2(pop stack -> 1 SCC);',
  },
  {
    name: 'Bridges & Articulation (Tarjan)',
    whenToUse:
      'Use Tarjan DFS discovery time (tin) and lowest reachable ancestor (low) to find critical edges (bridges: low[v] > tin[u]) or cut vertices (articulation points: low[v] >= tin[u]).',
    typicalComplexity: 'Time: O(V + E), Space: O(V + E)',
    keySignals: 'Critical connections, single point of failure edges/nodes',
    templateIdea: 'low[u] = min(low[u], low[v]); if (low[v] > tin[u]) bridge(u, v);',
  },
  {
    name: 'Shortest Path',
    whenToUse:
      'Choose by edge weights: BFS for unit weights, Dijkstra (min-heap) for non-negative weights, Bellman-Ford for negative weights/K-stops/negative cycles, Floyd-Warshall for all-pairs small V.',
    typicalComplexity: 'Dijkstra O((V+E) log V), Bellman O(VE), Floyd O(V^3)',
    keySignals: 'Minimum cost/time path, K stops, negative weights, all-pairs',
    templateIdea: 'if (dist[u] + w < dist[v]) { dist[v] = dist[u] + w; pq.push([dist[v], v]); }',
  },
  {
    name: 'Union Find (DSU)',
    whenToUse:
      'Use for dynamic connectivity, merging components, cycle detection in undirected graphs, and Kruskal MST. Combine path compression with union by rank/size for near-O(1) amortized ops.',
    typicalComplexity: 'Time: O(alpha(N)) per op, Space: O(N)',
    keySignals: 'Dynamic union/connected queries, network connections, island merging',
    templateIdea: 'find(x) { return p[x]===x ? x : p[x]=find(p[x]); }',
  },
  {
    name: 'Minimum Spanning Tree',
    whenToUse:
      "Use Kruskal's (sort edges + DSU) or Prim's (min-heap) to connect all V nodes with minimum total edge weight using V-1 edges.",
    typicalComplexity: 'Time: O(E log E), Space: O(V + E)',
    keySignals: 'Minimum cost to connect all nodes, road reparation',
    templateIdea: 'sort edges by w; for (u,v,w) if (find(u) !== find(v)) { union(u,v); mst += w; }',
  },
  {
    name: 'DP 1D',
    whenToUse:
      'Use when state depends on previous linear indices (i-1, i-2, ..., i-k) such as Fibonacci, Frog Jump, or House Robber. Often space-optimizes from O(N) array down to O(1) variables.',
    typicalComplexity: 'Time: O(N * K), Space: O(N) or O(1)',
    keySignals: 'Linear steps, non-adjacent pick/skip, min cost climb',
    templateIdea: 'dp[i] = best over j in 1..k of (dp[i - j] + cost(i - j, i));',
  },
  {
    name: 'DP 2D / Grid',
    whenToUse:
      'Use when state has two dimensions such as (row, col) on a grid or (day, lastActivity). Transition from top/left cells or previous row states, and optimize space to 1D row.',
    typicalComplexity: 'Time: O(R * C), Space: O(R * C) or O(C)',
    keySignals: 'Grid paths, Ninja training, multi-choice per day',
    templateIdea: 'dp[r][c] = dp[r-1][c] + dp[r][c-1];',
  },
  {
    name: 'DP on Stocks',
    whenToUse:
      'Model state as (index, holdingStatus, transactionsLeft/cooldown/fee). Decide buy, sell, or skip at each day; easily space-optimized to O(k) or O(1).',
    typicalComplexity: 'Time: O(N * K), Space: O(K) or O(1)',
    keySignals: 'Buy/sell stock with fee, cooldown, or at most K transactions',
    templateIdea: 'hold = max(hold, cash - price); cash = max(cash, hold + price - fee);',
  },
  {
    name: 'Knapsack',
    whenToUse:
      'Use for subset sum, partition equal subset, target sum, and coin change. Iterate capacity backwards for 0/1 Knapsack (each item once) and forwards for Unbounded Knapsack.',
    typicalComplexity: 'Time: O(N * W), Space: O(W)',
    keySignals: 'Subset sum, partition, coins, target sum, capacity W',
    templateIdea: 'for (w = W; w >= wt[i]; w--) dp[w] = max(dp[w], val[i] + dp[w - wt[i]]);',
  },
  {
    name: 'LCS / String DP',
    whenToUse:
      'Use 2D DP on prefixes s1[0..i] and s2[0..j] for Longest Common Subsequence/Substring, Palindromic Subsequence, Edit Distance, and Wildcard Matching.',
    typicalComplexity: 'Time: O(N * M), Space: O(min(N, M))',
    keySignals: 'Two strings, edit/match/common subsequence or substring',
    templateIdea: 'if (s[i-1] === t[j-1]) dp[i][j] = 1 + dp[i-1][j-1]; else max(top, left);',
  },
  {
    name: 'LIS',
    whenToUse:
      'Use O(N^2) DP when counting all LIS or reconstructing complex chains, and O(N log N) patience-sorting (binary search on tails array) when only length is needed.',
    typicalComplexity: 'Time: O(N log N) or O(N^2), Space: O(N)',
    keySignals: 'Increasing subsequence, Russian doll envelopes, count LIS',
    templateIdea: 'idx = lowerBound(tails, x); tails[idx] = x;',
  },
  {
    name: 'MCM / Partition DP',
    whenToUse:
      'Use interval DP dp[i][j] trying every split point k between i and j when the cost depends on merging subproblems (Matrix Chain Multiplication, Burst Balloons, Palindrome Partitioning).',
    typicalComplexity: 'Time: O(N^3) or O(N^2), Space: O(N^2)',
    keySignals: 'Optimal parenthesization, partition into min cuts/cost',
    templateIdea: 'for (len=2..n) for (i=0..n-len) for (k=i..j-1) dp[i][j] = min(...);',
  },
  {
    name: 'Trie',
    whenToUse:
      'Use prefix trees for fast string prefix queries, word counts, distinct substrings, or bit-level Trie (MSB to LSB) for Maximum XOR problems.',
    typicalComplexity: 'Time: O(L) or O(32 * N), Space: O(Total chars / bits)',
    keySignals: 'Prefix search, autocomplete, max XOR pair/queries',
    templateIdea: 'node = cur.children[bitOrChar] ??= new TrieNode();',
  },
  {
    name: 'String Matching',
    whenToUse:
      'Use KMP (LPS prefix-function), Z-algorithm, or Rabin-Karp (rolling hash) for O(N + M) exact substring matching and palindrome prefix problems.',
    typicalComplexity: 'Time: O(N + M), Space: O(N + M)',
    keySignals: 'First occurrence, LPS array, pattern matching, shortest palindrome',
    templateIdea: 'build LPS/Z array on pattern + "#" + text;',
  },
  {
    name: 'Bit Manipulation',
    whenToUse:
      'Use XOR cancellation (a ^ a = 0), bitmask subset enumeration (0 to 2^N - 1), and bit-by-bit counting mod 3 to achieve O(1) space.',
    typicalComplexity: 'Time: O(N) or O(N * 2^N) for subsets, Space: O(1)',
    keySignals: 'Single number, missing/repeating, bitmask subsets, XOR properties',
    templateIdea: 'x ^= num; rightmostSetBit = x & -x;',
  },
  {
    name: 'Math / Sieve',
    whenToUse:
      'Use Sieve of Eratosthenes to mark all primes up to N by crossing out multiples starting from p*p for each prime p <= sqrt(N).',
    typicalComplexity: 'Time: O(N log log N), Space: O(N)',
    keySignals: 'Count primes, prime factorization queries up to N',
    templateIdea: 'for (p=2; p*p<n; p++) if (isPrime[p]) for (j=p*p; j<n; j+=p) isPrime[j]=false;',
  },
];

export const PATTERN_MAP: Record<string, PatternMeta> = Object.fromEntries(
  PATTERN_META.map((p) => [p.name, p])
);
