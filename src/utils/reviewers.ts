/**
 * The people line on a restaurant row: who you know has reviewed the place.
 * "You’ve been", "ana", "You and ana", "ana and bo", "ana and 2 friends", "You, ana and 2 friends".
 */
export function reviewersLine(mine: boolean, friendNames: string[]): string | null {
  const [first, second] = friendNames;
  const others = friendNames.length - 1;
  if (!first) return mine ? 'You’ve been' : null;
  const friendsPart =
    others === 0 ? first : others === 1 && !mine ? `${first} and ${second}` : `${first} and ${others} ${others === 1 ? 'friend' : 'friends'}`;
  if (!mine) return friendsPart;
  return others === 0 ? `You and ${first}` : `You, ${friendsPart}`;
}

/** The same, for screen readers: "Reviewed by you and ana". */
export function reviewersSpoken(mine: boolean, friendNames: string[]): string | null {
  const line = reviewersLine(mine, friendNames);
  if (!line) return null;
  if (mine && friendNames.length === 0) return 'You’ve reviewed it';
  return `Reviewed by ${mine ? `you${line.slice(3)}` : line}`;
}
