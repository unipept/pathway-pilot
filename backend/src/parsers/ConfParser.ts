import { PathwayNode, RectanglePathwayNode, CirclePathwayNode, PolygonPathwayNode } from '../models/PathwayNode';

/* The image is twice as large as the map in the conf file */
const SCALE = 2;

export interface Shape {
    node: PathwayNode;
    place: string;          /* The place as it is written in the KGML files of the map */
}

/**
 * Reads the conf file of a map, which has the same shapes as the map on the KEGG website.
 * Every line has a shape, a link and a title, with a tab in between:
 * 
 *     rect (116,131) (162,148)        two corners of a box
 *     circ (164,95) 4                 center and radius of a compound
 *     line (1061,773,1135,773) 1      points and width of an arrow without a box
 *     poly (340,251,331,254,331,247)  head of an arrow, which has no node
 * 
 * @param conf  The content of the conf file
 * @returns     The shapes on the map
 */
export const parseConf = (conf: string): Shape[] => {
    const shapes: Shape[] = [];

    for (const line of conf.split('\n').filter(line => line.trim())) {
        const [ area, , title = '' ] = line.split('\t');
        const type = area.split(' ')[0];
        const numbers = (area.slice(type.length).match(/-?\d+/g) ?? []).map(Number);

        switch (type) {
            case 'rect': {
                const [ x1, y1, x2, y2 ] = numbers;
                shapes.push({
                    node: new RectanglePathwayNode(toImage(x1), toImage(y1), toImage(x2), toImage(y2), title),
                    // KGML has the center, rounded up
                    place: `${Math.ceil((x1 + x2) / 2)},${Math.ceil((y1 + y2) / 2)}`
                });
                break;
            }

            case 'circ':
            case 'filled_circ': {
                const [ x, y, r ] = numbers;
                shapes.push({
                    node: new CirclePathwayNode(toImage(x), toImage(y), r * SCALE, title),
                    place: `${x},${y}`
                });
                break;
            }

            case 'line': {
                const points = numbers.slice(0, -1);
                const width = numbers[numbers.length - 1];
                shapes.push({
                    node: new PolygonPathwayNode(outline(points, width).map(toImage).join(','), title),
                    place: points.join(',')
                });
                break;
            }

            case 'poly': break;

            default: console.warn(`Unknown shape in a conf file from KEGG: ${type}`);
        }
    }

    return shapes;
};

/**
 * Converts a coordinate in the conf file, where the first pixel is 0, to the image
 */
const toImage = (coordinate: number): number => (coordinate + 1) * SCALE;

/**
 * Draws a polygon around a line: along one side of all its parts, and back along the other
 * 
 * @param points    The points of the line: x, y, x, y, ...
 * @param width     The distance from the line to each side
 * @returns         The points of the polygon, in the same form
 */
const outline = (points: number[], width: number): number[] => {
    const side: number[][] = [];
    const back: number[][] = [];

    for (let i = 0; i + 3 < points.length; i += 2) {
        const [ x1, y1, x2, y2 ] = points.slice(i, i + 4);
        const [ dx, dy ] = Math.abs(x2 - x1) <= Math.abs(y2 - y1) ? [ width, 0 ] : [ 0, width ];

        // KEGG writes the points at the ends of a bend twice
        if (x1 !== x2 || y1 !== y2) {
            side.push([ x1 - dx, y1 - dy ], [ x2 - dx, y2 - dy ]);
            back.push([ x1 + dx, y1 + dy ], [ x2 + dx, y2 + dy ]);
        }
    }

    return [ ...side, ...back.reverse() ].flat();
};
