import { afterEach, describe, expect, it, vi } from 'vitest';

import { RectanglePathwayNode, CirclePathwayNode, PolygonPathwayNode } from '../../src/models/PathwayNode';
import { parseConf } from '../../src/parsers/ConfParser';

// The lines have the format of KEGG, but the places and most of the ids on them are made up.
const nodes = (...lines: string[]) => parseConf(lines.join('\n')).map(shape => shape.node);

describe('parseConf', () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('converts boxes and compounds to nodes on the image', () => {
        // The first pixel is 0 in the conf file, and the image is twice as large
        expect(nodes(
            'rect (9,19) (55,36)\t/dbget-bin/www_bget?K00001+1.1.1.1\tK00001 (adh), 1.1.1.1',
            'circ (99,28) 4\t/dbget-bin/www_bget?C00001\tC00001 (H2O)',
            'filled_circ (199,28) 7\t/dbget-bin/www_bget?C00022\tC00022 (Pyruvate)',
            ''
        )).toEqual([
            new RectanglePathwayNode(20, 40, 112, 74, 'K00001 (adh), 1.1.1.1'),
            new CirclePathwayNode(200, 58, 8, 'C00001 (H2O)'),
            new CirclePathwayNode(400, 58, 14, 'C00022 (Pyruvate)'),
        ]);
    });

    it('draws a polygon around a line', () => {
        expect(nodes(
            'line (9,59,49,59) 1\t/dbget-bin/www_bget?R00299\tR00299',
            'line (9,59,9,99) 3\t/dbget-bin/www_bget?R00299\tR00299'
        )).toEqual([
            new PolygonPathwayNode('20,118,100,118,100,122,20,122', 'R00299'),
            new PolygonPathwayNode('14,120,14,200,26,200,26,120', 'R00299'),
        ]);
    });

    it('draws a polygon around every part of a line with a bend', () => {
        // KEGG writes the points at the ends of a bend twice
        expect(nodes(
            'line (9,59,49,59,49,59,49,99) 1\t/dbget-bin/www_bget?R00299\tR00299'
        )).toEqual([
            new PolygonPathwayNode('20,118,100,118,98,120,98,200,102,200,102,120,100,122,20,122', 'R00299'),
        ]);
    });

    it('gives the places as they are in the KGML files of a map', () => {
        const shapes = parseConf([
            // The center of a box of 46 by 17 is between two pixels, and KGML has the lower one
            'rect (9,19) (55,36)\t/dbget-bin/www_bget?K00001\tK00001',
            'circ (99,28) 4\t/dbget-bin/www_bget?C00001\tC00001 (H2O)',
            'line (9,59,49,59,49,59,49,99) 1\t/dbget-bin/www_bget?R00299\tR00299',
        ].join('\n'));

        expect(shapes.map(shape => shape.place)).toEqual([ '32,28', '99,28', '9,59,49,59,49,59,49,99' ]);
    });

    it('leaves out the heads of arrows', () => {
        const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

        expect(nodes('poly (49,59,44,56,44,62)\t/dbget-bin/www_bget?R00299\tR00299')).toEqual([]);
        expect(warnSpy).not.toHaveBeenCalled();
    });

    it('logs a shape that it does not know, and still reads the other lines', () => {
        const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

        expect(nodes(
            'hexagon (1,2)\t/dbget-bin/www_bget?R00299\tR00299',
            'circ (99,28) 4\t/dbget-bin/www_bget?C00001\tC00001 (H2O)'
        )).toEqual([ new CirclePathwayNode(200, 58, 8, 'C00001 (H2O)') ]);
        expect(warnSpy).toHaveBeenCalledWith('Unknown shape in a conf file from KEGG: hexagon');
    });
});
