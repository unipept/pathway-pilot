import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// axios is mocked so that nothing here ever hits the network.
vi.mock('axios', () => ({
    default: {
        get: vi.fn(),
    },
}));

import axios from 'axios';
import KeggError from '../../src/errors/KeggError';
import { fetchImage, fetchText } from '../../src/services/KeggService';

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
});

describe('fetchImage', () => {
    it('gives the image as a data URL', async () => {
        const png = Buffer.from('not-a-real-png');
        vi.mocked(axios.get).mockResolvedValue({ data: png });

        expect(await finish(fetchImage('map00010/image2x'))).toBe(`data:image/png;base64,${png.toString('base64')}`);
        expect(axios.get).toHaveBeenCalledWith(
            'https://rest.kegg.jp/get/map00010/image2x',
            { responseType: 'arraybuffer', timeout: 30000 }
        );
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
});
