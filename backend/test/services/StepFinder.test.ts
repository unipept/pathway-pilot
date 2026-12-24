import { describe, expect, it } from 'vitest';

import { CirclePathwayNode, PathwayNode, PolygonPathwayNode, RectanglePathwayNode } from '../../src/models/PathwayNode';
import { findMissingSteps } from '../../src/services/StepFinder';

const compound = (x: number, y: number) => new CirclePathwayNode(x, y, 8, 'C00001 (H2O)');
const box = (x: number, y: number, title = 'K00001 (adh), 1.1.1.1, R00623') =>
    new RectanglePathwayNode(x - 46, y - 17, x + 46, y + 17, title);

const find = (...nodes: PathwayNode[]) => findMissingSteps([], nodes);

describe('findMissingSteps', () => {
    it('finds the step of a box between two compounds, in a row or in a column', () => {
        expect(find(compound(100, 100), box(200, 100), compound(300, 100))).toEqual([
            { nodes: [ 1 ], substrates: [ 0 ], products: [ 2 ], direction: 'unknown' },
        ]);
        expect(find(compound(100, 200), box(100, 100), compound(100, 0))).toEqual([
            { nodes: [ 1 ], substrates: [ 2 ], products: [ 0 ], direction: 'unknown' },
        ]);
    });

    it('takes the nearest compound on each side', () => {
        expect(find(compound(50, 100), compound(100, 100), box(200, 100), compound(300, 100), compound(350, 100))).toEqual([
            { nodes: [ 2 ], substrates: [ 1 ], products: [ 3 ], direction: 'unknown' },
        ]);
    });

    it('leaves out a box that has a step already', () => {
        const nodes = [ compound(100, 100), box(200, 100), compound(300, 100) ];

        expect(findMissingSteps([
            { nodes: [ 1 ], substrates: [ 2 ], products: [ 0 ], direction: 'forward' }
        ], nodes)).toEqual([]);
    });

    it('leaves out a box that is not an enzyme or a reaction', () => {
        const between = (title: string) => find(compound(100, 100), box(200, 100, title), compound(300, 100));

        expect(between('map00010: Glycolysis')).toEqual([]);
        expect(between('K99999 (abc)')).toEqual([]);
        expect(between('R00623')).toHaveLength(1);
    });

    it.each([
        [ 'with a compound on one side only', [ compound(100, 100) ] ],
        [ 'with a compound that is not in line with it', [ compound(100, 100), compound(300, 105) ] ],
        [ 'with a compound that is too far away', [ compound(100, 100), compound(461, 100) ] ],
        [ 'with compounds on all four sides', [ compound(100, 100), compound(300, 100), compound(200, 0), compound(200, 200) ] ],
        [ 'with another box before the compound', [ compound(200, 0), compound(200, 200), box(200, 65) ] ],
    ])('leaves out a box %s', (_, others) => {
        expect(find(box(200, 100), ...others)).toEqual([]);
    });

    it('ignores the lines, of which some maps have thousands', () => {
        const line = new PolygonPathwayNode('100,98,300,98,300,102,100,102', 'R00299');

        expect(find(line, compound(100, 100), box(200, 100), compound(300, 100))).toHaveLength(1);
    });
});
