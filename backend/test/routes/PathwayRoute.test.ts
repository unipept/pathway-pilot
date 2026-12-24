import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Express } from 'express';
import request from 'supertest';

// This is a separate file from MappingRoute.test.ts and ../app.test.ts
// specifically so KeggService can be mocked here: vi.mock is hoisted per test
// file, and those files import the real `app` at module scope for their own
// tests. Vitest gives every test file its own module registry, so mocking it
// and importing `app` here doesn't touch what they see. Same mocking pattern
// as ../services/PathwayService.test.ts, which already covers findPathway's
// parsing; this only proves the controller and route wire that service up
// correctly, nothing new about the parsing itself.
vi.mock('../../src/services/KeggService', async (importOriginal) => ({
    ...await importOriginal<typeof import('../../src/services/KeggService')>(),
    fetchText: vi.fn(),
    fetchImage: vi.fn(),
}));

import { CirclePathwayNode } from '../../src/models/PathwayNode';
import { fetchImage, fetchText } from '../../src/services/KeggService';

const image = 'data:image/png;base64,';

let app: Express;
let KeggError: typeof import('../../src/errors/KeggError').KeggError;

// PathwayService keeps what KEGG sent, so every test loads the app again.
beforeEach(async () => {
    vi.resetModules();
    ({ default: app } = await import('../../src/app'));
    ({ KeggError } = await import('../../src/errors/KeggError'));
});

afterEach(() => {
    vi.restoreAllMocks();
    vi.mocked(fetchText).mockReset();
    vi.mocked(fetchImage).mockReset();
});

describe('GET /pathway/:pathwayId', () => {
    it('returns 200 with the { image, nodes } shape, never touching the network', async () => {
        vi.mocked(fetchText).mockResolvedValue('circ (99,28) 4\t/dbget-bin/www_bget?C00001\tC00001 (H2O)');
        vi.mocked(fetchImage).mockResolvedValue(image);

        const res = await request(app).get('/pathway/map00010');

        expect(res.status).toBe(200);
        expect(res.body.image).toBe(image);
        expect(res.body.nodes).toEqual([ new CirclePathwayNode(200, 58, 8, 'C00001 (H2O)') ]);
    });

    it('answers 404 for a pathway that is not in the mapping tables', async () => {
        vi.spyOn(console, 'warn').mockImplementation(() => {});

        const res = await request(app).get('/pathway/map99999');

        expect(res.status).toBe(404);
        expect(res.body).toEqual({ error: 'Pathway not found' });
    });

    it('answers 502 when KEGG cannot be reached, without leaking the upstream error', async () => {
        const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.mocked(fetchText).mockRejectedValue(new KeggError('getaddrinfo ENOTFOUND rest.kegg.jp'));
        vi.mocked(fetchImage).mockResolvedValue(image);

        const res = await request(app).get('/pathway/map00010');

        expect(res.status).toBe(502);
        // The upstream message names an internal host and must not reach the
        // caller, only the log.
        expect(res.body).toEqual({ error: 'KEGG is not available' });
        expect(errorSpy).toHaveBeenCalledWith('[502] GET /pathway/map00010 - getaddrinfo ENOTFOUND rest.kegg.jp');
    });

    // Without this, a stray try/catch around only the conf file would still pass.
    it('answers 502 when the conf file arrives but the image does not', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.mocked(fetchText).mockResolvedValue('circ (99,28) 4\t/dbget-bin/www_bget?C00001\tC00001 (H2O)');
        vi.mocked(fetchImage).mockRejectedValue(new KeggError('Request failed with status code 404'));

        const res = await request(app).get('/pathway/map00010');

        expect(res.status).toBe(502);
        expect(res.body).toEqual({ error: 'KEGG is not available' });
    });
});

describe('GET /pathway/:pathwayId/steps', () => {
    it('returns 200 with the { nodes, steps, links } shape', async () => {
        vi.mocked(fetchText).mockImplementation(async file => file === 'map00010/conf'
            ? 'circ (99,28) 4\t/dbget-bin/www_bget?C00001\tC00001 (H2O)'
            : '<pathway/>'
        );

        const res = await request(app).get('/pathway/map00010/steps');

        expect(res.status).toBe(200);
        expect(res.body).toEqual({
            nodes: [ new CirclePathwayNode(200, 58, 8, 'C00001 (H2O)') ],
            steps: [],
            links: [],
        });
        expect(fetchImage).not.toHaveBeenCalled();
    });

    it('answers 404 for a pathway that is not in the mapping tables', async () => {
        vi.spyOn(console, 'warn').mockImplementation(() => {});

        const res = await request(app).get('/pathway/map99999/steps');

        expect(res.status).toBe(404);
        expect(res.body).toEqual({ error: 'Pathway not found' });
    });
});
