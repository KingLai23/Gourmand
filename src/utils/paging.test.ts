import { fetchAllPages } from './paging';

/** A fake query over `total` rows numbered from 0, recording the ranges asked for. */
function fakeQuery(total: number) {
  const ranges: [number, number][] = [];
  const fetchPage = async (from: number, to: number) => {
    ranges.push([from, to]);
    return Array.from({ length: Math.max(0, Math.min(to, total - 1) - from + 1) }, (_, i) => from + i);
  };
  return { fetchPage, ranges };
}

describe('fetchAllPages', () => {
  it('needs one request when everything fits on the first page', async () => {
    const q = fakeQuery(3);
    expect(await fetchAllPages(q.fetchPage, 1000)).toEqual([0, 1, 2]);
    expect(q.ranges).toEqual([[0, 999]]);
  });

  it('keeps going until a page comes back short, in order', async () => {
    const q = fakeQuery(5);
    expect(await fetchAllPages(q.fetchPage, 2)).toEqual([0, 1, 2, 3, 4]);
    expect(q.ranges).toEqual([[0, 1], [2, 3], [4, 5]]);
  });

  it('asks once more after an exactly full last page, and handles no rows', async () => {
    const full = fakeQuery(4);
    expect(await fetchAllPages(full.fetchPage, 2)).toEqual([0, 1, 2, 3]);
    expect(full.ranges).toEqual([[0, 1], [2, 3], [4, 5]]);
    expect(await fetchAllPages(fakeQuery(0).fetchPage, 2)).toEqual([]);
  });
});
