import { afterEach, describe, expect, it, vi } from 'vitest';

// KeggService is mocked so that nothing findPathway does ever hits the network -
// this is an explicit acceptance criterion, not just a convenience.
vi.mock('../../src/services/KeggService', () => ({
    fetchText: vi.fn(),
    fetchImage: vi.fn(),
}));

import { CirclePathwayNode } from '../../src/models/PathwayNode';
import { fetchImage, fetchText } from '../../src/services/KeggService';
import { findPathway } from '../../src/services/PathwayService';

const conf = 'circ (99,28) 4\t/dbget-bin/www_bget?C00001\tC00001 (H2O)\n';
const image = 'data:image/png;base64,';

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
