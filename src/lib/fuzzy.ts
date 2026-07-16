/** Simple Levenshtein distance. */
export function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const row = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) row[j] = j;

  for (let i = 1; i <= m; i++) {
    let prev = i - 1;
    row[0] = i;
    for (let j = 1; j <= n; j++) {
      const tmp = row[j]!;
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      row[j] = Math.min(
        row[j]! + 1,
        row[j - 1]! + 1,
        prev + cost,
      );
      prev = tmp;
    }
  }
  return row[n]!;
}

export type MatchKind = "exact" | "alias" | "prefix" | "substring" | "fuzzy";

export interface ScoredMatch<T> {
  item: T;
  score: number;
  kind: MatchKind;
}

/**
 * Score a candidate name/aliases against a query.
 * Higher is better. 0 means no match.
 */
export function scoreMatch(
  query: string,
  name: string,
  aliases: string[] = [],
): { score: number; kind: MatchKind } | null {
  const q = query.toLowerCase();
  const n = name.toLowerCase();
  const als = aliases.map((a) => a.toLowerCase());

  if (n === q) return { score: 1000, kind: "exact" };
  if (als.includes(q)) return { score: 900, kind: "alias" };
  if (n.startsWith(q)) return { score: 700 + (q.length / n.length) * 50, kind: "prefix" };
  if (als.some((a) => a.startsWith(q))) {
    return { score: 650, kind: "prefix" };
  }
  if (n.includes(q)) return { score: 400 + (q.length / n.length) * 50, kind: "substring" };
  if (als.some((a) => a.includes(q))) return { score: 350, kind: "substring" };

  const dist = levenshtein(q, n);
  if (dist <= 2 && q.length >= 2) {
    return { score: 200 - dist * 30, kind: "fuzzy" };
  }
  for (const a of als) {
    const d = levenshtein(q, a);
    if (d <= 2 && q.length >= 2) {
      return { score: 180 - d * 30, kind: "fuzzy" };
    }
  }

  return null;
}

export function rankMatches<T>(
  query: string,
  items: T[],
  getName: (item: T) => string,
  getAliases: (item: T) => string[] = () => [],
): ScoredMatch<T>[] {
  const results: ScoredMatch<T>[] = [];
  for (const item of items) {
    const m = scoreMatch(query, getName(item), getAliases(item));
    if (m && m.score > 0) {
      results.push({ item, score: m.score, kind: m.kind });
    }
  }
  return results.sort((a, b) => b.score - a.score);
}
