/**
 * Every row of a query, fetched page by page: Supabase returns at most 1,000 rows per request.
 * `fetchPage(from, to)` gets rows `from` to `to` inclusive; a page shorter than `pageSize` is the
 * last one.
 */
export async function fetchAllPages<T>(
  fetchPage: (from: number, to: number) => Promise<T[]>,
  pageSize = 1000,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const page = await fetchPage(from, from + pageSize - 1);
    rows.push(...page);
    if (page.length < pageSize) return rows;
  }
}
