/**
 * Turn what the user typed into a "contains" pattern for SQL ILIKE. Escapes the wildcard
 * characters % and _ (and the escape character \) so "50%" finds "50%", not everything.
 * Returns null when there is nothing worth searching for.
 */
export function containsPattern(query: string): string | null {
  const trimmed = query.trim().replace(/\s+/g, ' ');
  if (trimmed.length < 1) return null;
  return `%${trimmed.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}
