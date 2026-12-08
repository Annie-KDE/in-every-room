export const DEFAULT_ROOM = "Elsewhere";

const LEGACY_DEFAULT_ROOM = "Unsorted Universes";

function collapseWhitespace(value: string): string {
  return value.trim().replace(/\s+/gu, " ");
}

function caseFold(value: string): string {
  return value.toLocaleLowerCase("en-US");
}

function compareExactSpellings(left: string, right: string): number {
  if (left === right) return 0;
  return left < right ? -1 : 1;
}

export function displayRoomName(value: unknown): string {
  if (typeof value !== "string") return DEFAULT_ROOM;

  const cleaned = collapseWhitespace(value);
  if (!cleaned || caseFold(cleaned) === caseFold(LEGACY_DEFAULT_ROOM)) {
    return DEFAULT_ROOM;
  }
  return cleaned;
}

export function roomComparisonKey(value: unknown): string {
  return caseFold(displayRoomName(value));
}

export function canonicalRoomName(
  value: unknown,
  existingRooms: Iterable<unknown>,
): string {
  const requested = displayRoomName(value);
  const requestedKey = roomComparisonKey(requested);
  const spellings = new Map<string, number>();

  for (const existingRoom of existingRooms) {
    const spelling = displayRoomName(existingRoom);
    if (roomComparisonKey(spelling) !== requestedKey) continue;
    spellings.set(spelling, (spellings.get(spelling) ?? 0) + 1);
  }

  const [mostUsed] = [...spellings.entries()].sort(
    ([leftSpelling, leftCount], [rightSpelling, rightCount]) =>
      rightCount - leftCount ||
      compareExactSpellings(leftSpelling, rightSpelling),
  );

  return mostUsed?.[0] ?? requested;
}
