import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// axios is mocked so that nothing here ever hits the network.
vi.mock('axios', () => ({
    default: {
        get: vi.fn(),
    },
}));

import axios from 'axios';
import KeggError from '../../src/errors/KeggError';
import { fetchImage, fetchText, keep } from '../../src/services/KeggService';

// fetchFile waits between two requests, and the fake timers skip that wait.
beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    vi.useRealTimers();
    vi.mocked(axios.get).mockReset();
});

const finish = async <T>(promise: Promise<T>): Promise<T> => {
    // Without a handler, a promise that fails during the wait is an unhandled rejection
    promise.catch(() => {});
    await vi.runAllTimersAsync();
    return promise;
};

describe('fetchText', () => {
    it('gives the content of a file', async () => {
        vi.mocked(axios.get).mockResolvedValue({ data: 'content' });

        expect(await finish(fetchText('map00010/conf'))).toBe('content');
        expect(axios.get).toHaveBeenCalledWith(
            'https://rest.kegg.jp/get/map00010/conf',
            { responseType: 'text', timeout: 30000 }
        );
    });

    it('throws a KeggError that names the file when the request fails', async () => {
        vi.mocked(axios.get).mockRejectedValue(new Error('getaddrinfo ENOTFOUND rest.kegg.jp'));

        const error = await finish(fetchText('map00010/conf')).catch(e => e);

        expect(error).toBeInstanceOf(KeggError);
        expect(error.message).toBe('No map00010/conf from KEGG: getaddrinfo ENOTFOUND rest.kegg.jp');
    });

    it('passes on the status code of KEGG', async () => {
        vi.mocked(axios.get).mockRejectedValue(
            Object.assign(new Error('Request failed with status code 404'), { response: { status: 404 } })
        );

        expect(await finish(fetchText('rn04110/kgml')).catch(e => e)).toMatchObject({ status: 404 });
    });

    it('throws when the end of the file is missing', async () => {
        vi.mocked(axios.get).mockResolvedValue({ data: '<pathway name="path:rn00010">' });

        await expect(finish(fetchText('rn00010/kgml', '</pathway>'))).rejects.toThrow('No rn00010/kgml from KEGG: </pathway> is missing');
    });
});

describe('fetchImage', () => {
    it('gives the image as a data URL', async () => {
        const png = Buffer.from('not-a-real-png IEND');
        vi.mocked(axios.get).mockResolvedValue({ data: png });

        expect(await finish(fetchImage('map00010/image2x'))).toBe(`data:image/png;base64,${png.toString('base64')}`);
        expect(axios.get).toHaveBeenCalledWith(
            'https://rest.kegg.jp/get/map00010/image2x',
            { responseType: 'arraybuffer', timeout: 30000 }
        );
    });

    it.each([ 'a page', 'the first half of a png' ])('throws when KEGG sends %s, so that it is not kept', async content => {
        vi.mocked(axios.get).mockResolvedValue({ data: Buffer.from(content) });

        await expect(finish(fetchImage('map00010/image2x'))).rejects.toThrow('No map00010/image2x from KEGG: IEND is missing');
    });
});

describe('the limit of KEGG', () => {
    it('never sends more than 3 requests per second', async () => {
        const times: number[] = [];
        vi.mocked(axios.get).mockImplementation(async () => {
            times.push(Date.now());
            return { data: '' };
        });

        await finish(Promise.all(Array.from({ length: 10 }, () => fetchText('map00010/conf'))));

        expect(times).toHaveLength(10);
        for (let i = 3; i < times.length; i++) {
            expect(times[i] - times[i - 3]).toBeGreaterThan(1000);
        }
    });

    it('refuses a request that has to wait for more than a minute', async () => {
        vi.mocked(axios.get).mockResolvedValue({ data: 'content' });
        const start = Date.now();

        const results = await finish(Promise.allSettled(Array.from({ length: 500 }, () => fetchText('map00010/conf'))));

        expect(Date.now() - start).toBeGreaterThan(59 * 1000);
        expect(Date.now() - start).toBeLessThanOrEqual(60 * 1000);
        expect(results[0]).toEqual({ status: 'fulfilled', value: 'content' });
        expect(results[499]).toMatchObject({
            reason: new KeggError('No map00010/conf from KEGG: too many requests are waiting')
        });
        // The refused requests are not in the queue, so the next one is right after the others
        expect(await finish(fetchText('map00010/conf'))).toBe('content');
    });
});

describe('keep', () => {
    it('loads an id once, also when it is asked again before the answer is there', async () => {
        const load = vi.fn(async (id: string) => `answer for ${id}`);
        const find = keep(load);

        expect(await Promise.all([ find('a'), find('a'), find('b') ])).toEqual([ 'answer for a', 'answer for a', 'answer for b' ]);
        expect(await find('a')).toBe('answer for a');
        expect(load.mock.calls).toEqual([ [ 'a' ], [ 'b' ] ]);
    });

    it('does not keep a failure, so that the next request tries again', async () => {
        const load = vi.fn(async () => 'answer').mockRejectedValueOnce(new KeggError('KEGG is down'));
        const find = keep(load);

        await expect(find('a')).rejects.toThrow('KEGG is down');
        expect(await find('a')).toBe('answer');
        expect(load).toHaveBeenCalledTimes(2);
    });

    it('forgets the least recently used id when it has 200', async () => {
        const load = vi.fn(async (id: string) => id);
        const find = keep(load);

        for (let i = 0; i < 200; i++) {
            await find(`${i}`);
        }
        await find('0');
        await find('one more');
        load.mockClear();

        await find('0');
        expect(load).not.toHaveBeenCalled();
        await find('1');
        expect(load).toHaveBeenCalledWith('1');
    });
});
