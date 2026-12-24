import { CirclePathwayNode, PathwayNode, RectanglePathwayNode } from '../models/PathwayNode';
import { PathwayStep } from '../models/PathwaySteps';

/* Distances on the image, where most boxes are 92 wide and 34 high */
const MAX_OFFSET   = 4;         /* From a compound to the line through the center of the box */
const MAX_DISTANCE = 260;       /* From a compound to the center of the box */

/**
 * Finds the steps that are on the image, but not in the KGML file of KEGG. If the box of an
 * enzyme is right between two compounds, its step is between those. The direction is unknown,
 * as it is only on the image.
 * 
 * @param steps The steps in the KGML file
 * @param nodes The nodes of the map
 * @returns     The steps of the other boxes
 */
export const findMissingSteps = (steps: PathwayStep[], nodes: PathwayNode[]): PathwayStep[] => {
    const done = new Set(steps.flatMap(step => step.nodes));

    return nodes.flatMap((node, index): PathwayStep[] => {
        if (done.has(index) || !(node instanceof RectanglePathwayNode) || !node.info.isEnzyme()) {
            return [];
        }

        const [ left, right, above, below ] = [ [ -1, 0 ], [ 1, 0 ], [ 0, -1 ], [ 0, 1 ] ]
            .map(([ dx, dy ]) => findCompound(node, nodes, dx, dy));
        const sides = [ [ left, right ], [ above, below ] ]
            .map(side => side.filter(compound => compound !== undefined))
            .filter(side => side.length === 2);

        // With compounds on all four sides, it is not clear which two belong to the box
        if (sides.length !== 1) {
            return [];
        }

        const [ substrate, product ] = sides[0];

        return [ { nodes: [ index ], substrates: [ substrate ], products: [ product ], direction: 'unknown' } ];
    });
};

/**
 * Finds the compound that is next to a box in the direction (dx, dy), without a box in between
 */
const findCompound = (box: RectanglePathwayNode, nodes: PathwayNode[], dx: number, dy: number): number | undefined => {
    const [ boxX, boxY ] = centerOf(box);

    const [ nearest ] = nodes
        .map((node, index) => {
            const [ x, y ] = centerOf(node);
            const distance = (x - boxX) * dx + (y - boxY) * dy;
            const offset = Math.abs((x - boxX) * dy + (y - boxY) * dx);
            return { node, index, distance, offset };
        })
        .filter(({ distance, offset }) => distance > 0 && distance <= MAX_DISTANCE && offset <= MAX_OFFSET)
        .sort((a, b) => a.distance - b.distance);

    return nearest?.node instanceof CirclePathwayNode ? nearest.index : undefined;
};

const centerOf = (node: PathwayNode): [ number, number ] => {
    if (node instanceof RectanglePathwayNode) {
        return [ (node.x1 + node.x2) / 2, (node.y1 + node.y2) / 2 ];
    }

    if (node instanceof CirclePathwayNode) {
        return [ node.x, node.y ];
    }

    // An arrow is never next to a box
    return [ Infinity, Infinity ];
};
