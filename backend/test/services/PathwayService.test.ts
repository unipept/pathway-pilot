import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// KeggService is mocked so that nothing findPathway does ever hits the network -
// this is an explicit acceptance criterion, not just a convenience.
vi.mock('../../src/services/KeggService', async (importOriginal) => ({
    ...await importOriginal<typeof import('../../src/services/KeggService')>(),
    fetchText: vi.fn(),
    fetchImage: vi.fn(),
}));

import { CirclePathwayNode } from '../../src/models/PathwayNode';
import { fetchImage, fetchText } from '../../src/services/KeggService';

const conf = 'circ (99,28) 4\t/dbget-bin/www_bget?C00001\tC00001 (H2O)\n';
const image = 'data:image/png;base64,';

let findPathway: typeof import('../../src/services/PathwayService').findPathway;
let findPathwaySteps: typeof import('../../src/services/PathwayService').findPathwaySteps;

// PathwayService keeps what KEGG sent, so every test loads it again.
beforeEach(async () => {
    vi.resetModules();
    ({ findPathway, findPathwaySteps } = await import('../../src/services/PathwayService'));
});

afterEach(() => {
    vi.restoreAllMocks();
    vi.mocked(fetchText).mockReset();
    vi.mocked(fetchImage).mockReset();
});

describe('findPathway', () => {
    it('gives the image, and the nodes in the conf file', async () => {
        vi.mocked(fetchText).mockResolvedValue(conf);
        vi.mocked(fetchImage).mockResolvedValue(image);

        expect(await findPathway('map00010')).toEqual({
            image,
            nodes: [ new CirclePathwayNode(200, 58, 8, 'C00001 (H2O)') ]
        });
        expect(fetchText).toHaveBeenCalledWith('map00010/conf');
        expect(fetchImage).toHaveBeenCalledWith('map00010/image2x');
    });

    it('asks KEGG only once for the same pathway', async () => {
        vi.mocked(fetchText).mockResolvedValue(conf);
        vi.mocked(fetchImage).mockResolvedValue(image);

        const pathway = await findPathway('map00010');

        expect(await findPathway('map00010')).toEqual(pathway);
        expect(fetchText).toHaveBeenCalledTimes(1);
        expect(fetchImage).toHaveBeenCalledTimes(1);
    });

    it('throws when the conf file has no nodes, instead of giving an empty map', async () => {
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        vi.mocked(fetchText).mockResolvedValue('<html><body>Under maintenance</body></html>');
        vi.mocked(fetchImage).mockResolvedValue(image);

        await expect(findPathway('map00010')).rejects.toThrow('No nodes in map00010/conf from KEGG');
    });

    it('does not ask KEGG for a pathway that is not in the mapping tables', async () => {
        await expect(findPathway('map99999')).rejects.toThrow('Pathway not found');
        expect(fetchText).not.toHaveBeenCalled();
        expect(fetchImage).not.toHaveBeenCalled();
    });
});

describe('findPathwaySteps', () => {
    // A made-up map with a compound, a box, a compound, and the box of another map
    const files: Record<string, string> = {
        'map00010/conf': [
            'circ (100,50) 4\t-\tC00001 (H2O)',
            'rect (127,41) (173,58)\t-\tK00001 (adh), 1.1.1.1, R00623',
            'circ (200,50) 4\t-\tC00022 (Pyruvate)',
            'rect (170,80) (230,100)\t-\tmap01100: Metabolic pathways',
        ].join('\n'),
        'rn00010/kgml': `<pathway name="path:rn00010" org="rn" number="00010">
            <entry id="1" name="cpd:C00001" type="compound"><graphics type="circle" x="100" y="50"/></entry>
            <entry id="2" name="rn:R00623" type="reaction"><graphics type="rectangle" x="150" y="50"/></entry>
            <entry id="3" name="cpd:C00022" type="compound"><graphics type="circle" x="200" y="50"/></entry>
            <entry id="4" name="path:map01100" type="map"><graphics type="roundrectangle" x="200" y="90"/></entry>
            <relation entry1="2" entry2="4" type="maplink"><subtype name="compound" value="3"/></relation>
            <reaction id="2" name="rn:R00623" type="irreversible"><substrate id="1"/><product id="3"/></reaction>
        </pathway>`,
    };

    it('gives the nodes in the conf file, and the steps and links between them in the KGML file', async () => {
        vi.mocked(fetchText).mockImplementation(async file => files[file]);

        const { nodes, steps, links } = await findPathwaySteps('map00010');

        expect(nodes).toHaveLength(4);
        expect(steps).toEqual([ { nodes: [ 1 ], substrates: [ 0 ], products: [ 2 ], direction: 'forward' } ]);
        expect(links).toEqual([ { node: 3, compound: 2 } ]);
    });

    it('gives only the steps on the image for a map for which KEGG has no KGML file', async () => {
        vi.mocked(fetchText).mockImplementation(async file => {
            if (file === 'rn00010/kgml') {
                throw Object.assign(new Error(), { status: 404 });
            }

            return files[file];
        });

        const { nodes, steps, links } = await findPathwaySteps('map00010');

        expect(nodes).toHaveLength(4);
        expect(steps).toEqual([ { nodes: [ 1 ], substrates: [ 0 ], products: [ 2 ], direction: 'unknown' } ]);
        expect(links).toEqual([]);
    });

    it('throws when KEGG does not send the KGML file for another reason', async () => {
        vi.mocked(fetchText).mockImplementation(async file => {
            if (file === 'rn00010/kgml') {
                throw new Error('timeout of 30000ms exceeded');
            }

            return files[file];
        });

        await expect(findPathwaySteps('map00010')).rejects.toThrow('timeout of 30000ms exceeded');
    });

    it('throws when the KGML file has no pathway, instead of giving only the steps on the image', async () => {
        vi.mocked(fetchText).mockImplementation(async file => files[file].replaceAll('pathway', 'html'));

        await expect(findPathwaySteps('map00010')).rejects.toThrow('No pathway in the KGML file of map00010 from KEGG');
    });

    it('asks KEGG only once for the same file, also for one that findPathway uses', async () => {
        vi.mocked(fetchText).mockImplementation(async file => files[file]);
        vi.mocked(fetchImage).mockResolvedValue(image);

        await findPathway('map00010');
        await findPathwaySteps('map00010');
        await findPathwaySteps('map00010');

        expect(vi.mocked(fetchText).mock.calls).toEqual([ [ 'map00010/conf' ], [ 'rn00010/kgml' ] ]);
    });
});
