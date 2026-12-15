import type { DraftPhoto } from '@/utils/validation';

import { uploadDraftPhotos } from './reviewPhotos';

// Each upload waits until the test settles it, so the tests choose the order uploads finish in.
type Pending = { path: string; resolve: () => void; reject: (e: Error) => void };
let pending: Pending[] = [];
let inFlight = 0;
let maxInFlight = 0;
const mockRemove = jest.fn(async (_paths: string[]) => ({ error: null }));
// Small copies settle at once, failing for paths listed in smallFailures.
let smallFailures = new Set<string>();
const mockUpload = jest.fn((path: string) =>
  path.endsWith('_sm.jpg')
    ? Promise.resolve(smallFailures.has(path) ? { error: new Error('storage full') } : { error: null })
    : new Promise<{ error: null }>((resolve, reject) => {
        inFlight += 1;
        maxInFlight = Math.max(maxInFlight, inFlight);
        const done = () => (inFlight -= 1);
        pending.push({
          path,
          resolve: () => {
            done();
            resolve({ error: null });
          },
          reject: (e) => {
            done();
            reject(e);
          },
        });
      }),
);

jest.mock('@/lib/supabase', () => ({
  supabase: { storage: { from: () => ({ upload: mockUpload, remove: mockRemove }) } },
  supabaseUrl: 'https://example.supabase.co',
  supabaseAnonKey: 'anon',
}));
jest.mock('expo-file-system', () => ({
  File: class {
    async arrayBuffer() {
      return new ArrayBuffer(8);
    }
  },
}));
jest.mock('expo-image-manipulator', () => ({
  ImageManipulator: {
    manipulate: (uri: string) => ({
      renderAsync: async () => ({
        saveAsync: async () => ({ uri: uri.replace('.jpg', '-small.jpg') }),
      }),
    }),
  },
  SaveFormat: { JPEG: 'jpeg' },
}));
jest.mock('expo-image-picker', () => ({}));

const USER = '11111111-1111-4111-8111-111111111111';
const local = (n: number): DraftPhoto => ({ kind: 'local', uri: `file:///photo${n}.jpg`, key: `k${n}` });
const stored = (path: string): DraftPhoto => ({ kind: 'stored', path, key: path });

const small = (path: string) => path.replace(/\.jpg$/, '_sm.jpg');
const uploadedPaths = () => mockUpload.mock.calls.map((call) => call[0]);

/** Let the uploads that can start, start (they read the file first). */
const flush = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  pending = [];
  smallFailures = new Set();
  inFlight = 0;
  maxInFlight = 0;
  mockUpload.mockClear();
  mockRemove.mockClear();
});

describe('uploadDraftPhotos', () => {
  it('uploads the new photos at the same time', async () => {
    const result = uploadDraftPhotos(USER, [local(1), local(2), local(3), local(4)]);
    await flush();
    expect(maxInFlight).toBe(4);
    pending.forEach((p) => p.resolve());
    await result;
  });

  it('returns the paths in the order the photos were picked, whatever order they finish in', async () => {
    const result = uploadDraftPhotos(USER, [local(1), stored(`${USER}/kept.jpg`), local(3)]);
    await flush();
    const [first, third] = pending;
    third.resolve();
    first.resolve();
    const { paths, uploaded } = await result;
    expect(paths).toEqual([first.path, `${USER}/kept.jpg`, third.path]);
    expect(uploaded).toEqual([first.path, third.path]);
  });

  it('keeps photos that are already stored without uploading them again', async () => {
    const { paths, uploaded } = await uploadDraftPhotos(USER, [stored(`${USER}/a.jpg`), stored(`${USER}/b.jpg`)]);
    expect(paths).toEqual([`${USER}/a.jpg`, `${USER}/b.jpg`]);
    expect(uploaded).toEqual([]);
    expect(mockUpload).not.toHaveBeenCalled();
  });

  it('deletes every photo that did upload when one fails', async () => {
    const result = uploadDraftPhotos(USER, [local(1), local(2), local(3)]);
    await flush();
    const [a, b, c] = pending;
    a.resolve();
    b.reject(new Error('network down'));
    c.resolve();
    await expect(result).rejects.toThrow(/Couldn’t upload your photos.*network down/);
    expect(mockRemove).toHaveBeenCalledTimes(1);
    expect(mockRemove.mock.calls[0][0].sort()).toEqual([a.path, c.path, small(a.path), small(c.path)].sort());
  });

  it('also deletes a photo that finishes uploading after another one has failed', async () => {
    const result = uploadDraftPhotos(USER, [local(1), local(2), local(3), local(4)]);
    let settled = false;
    result.catch(() => (settled = true));
    await flush();
    const [a, b, c, d] = pending;
    a.resolve();
    c.reject(new Error('timeout'));
    await flush();
    // The error must wait for the uploads still in flight, or they would be left behind.
    expect(settled).toBe(false);
    b.resolve();
    d.resolve();
    await expect(result).rejects.toThrow(/Couldn’t upload your photos/);
    expect(mockRemove.mock.calls.flatMap((call) => call[0]).sort()).toEqual(
      [a.path, b.path, d.path, small(a.path), small(b.path), small(d.path)].sort(),
    );
    // No small copies are made for a review that failed.
    expect(uploadedPaths().filter((p) => p.endsWith('_sm.jpg'))).toEqual([]);
  });

  it('uploads a small copy of each new photo after the full photos', async () => {
    const result = uploadDraftPhotos(USER, [local(1), stored(`${USER}/kept.jpg`), local(3)]);
    await flush();
    expect(uploadedPaths().filter((p) => p.endsWith('_sm.jpg'))).toEqual([]);
    pending.forEach((p) => p.resolve());
    const { uploaded } = await result;
    expect(
      uploadedPaths()
        .filter((p) => p.endsWith('_sm.jpg'))
        .sort(),
    ).toEqual(uploaded.map(small).sort());
  });

  it('still saves the review when a small copy fails to upload', async () => {
    const result = uploadDraftPhotos(USER, [local(1), local(2)]);
    await flush();
    const [a, b] = pending;
    smallFailures.add(small(a.path));
    a.resolve();
    b.resolve();
    const { paths } = await result;
    expect(paths).toEqual([a.path, b.path]);
    expect(mockRemove).not.toHaveBeenCalled();
  });
});
