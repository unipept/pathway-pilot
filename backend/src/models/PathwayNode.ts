import NodeInformation from "./NodeInformation";
import PathwayShape from "./PathwayShapes";

export class PathwayNode {
    constructor(
        private shape: PathwayShape,    /* Shape of the node */
        readonly info: NodeInformation  /* Information about the node */
    ) {}
};

export class RectanglePathwayNode extends PathwayNode {
    constructor(
        readonly x1: number,            /* X coordinate of the top left corner */
        readonly y1: number,            /* Y coordinate of the top left corner */
        readonly x2: number,            /* X coordinate of the bottom right corner */
        readonly y2: number,            /* Y coordinate of the bottom right corner */
        title: string,                  /* Title of the node */
    ) { super(PathwayShape.RECTANGLE, new NodeInformation(title)); }
};

export class CirclePathwayNode extends PathwayNode {
    constructor(
        readonly x: number,             /* X coordinate of the center */
        readonly y: number,             /* Y coordinate of the center */
        private r: number,              /* Radius of the circle */
        title: string,                  /* Title of the node */
    ) { super(PathwayShape.CIRCLE, new NodeInformation(title)); }
};

export class PolygonPathwayNode extends PathwayNode {
    constructor(
        private points: string,         /* Points of the polygon */
        title: string,                  /* Title of the node */
    ) { super(PathwayShape.POLYGON, new NodeInformation(title)); }
};
