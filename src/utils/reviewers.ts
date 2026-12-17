/**
 * The people line on a restaurant row: who you know has reviewed the place.
 * "You’ve been", "ana", "You and ana", "ana and bo", "ana and 2 others", "You, ana and 2 others".
 */
export function reviewersLine(mine: boolean, followingNames: string[]): string | null {
  const [first, second] = followingNames;
  const others = followingNames.length - 1;
  if (!first) return mine ? 'You’ve been' : null;
  const namesPart =
    others === 0 ? first : others === 1 && !mine ? `${first} and ${second}` : `${first} and ${others} ${others === 1 ? 'other' : 'others'}`;
  if (!mine) return namesPart;
  return others === 0 ? `You and ${first}` : `You, ${namesPart}`;
}

/** The same, for screen readers: "Reviewed by you and ana". */
export function reviewersSpoken(mine: boolean, followingNames: string[]): string | null {
  const line = reviewersLine(mine, followingNames);
  if (!line) return null;
  if (mine && followingNames.length === 0) return 'You’ve reviewed it';
  return `Reviewed by ${mine ? `you${line.slice(3)}` : line}`;
}
