import { PathwayNode } from "./PathwayNode";

/**
 * The steps between the compounds of a pathway. In a step and in a link, a node is a number:
 * its index in nodes.
 */
export interface PathwaySteps {
    nodes: PathwayNode[];       /* Nodes of the pathway, the same as in Pathway */
    steps: PathwayStep[];       /* Steps of the pathway */
    links: PathwayLink[];       /* Links to other pathways */
};

/**
 * If the direction is unknown, the substrates and products can be the other way around.
 */
export interface PathwayStep {
    nodes: number[];            /* The box of the step, or the lines of a step without a box */
    substrates: number[];       /* The compounds that go in */
    products: number[];         /* The compounds that come out */
    direction: "forward" | "both" | "unknown";
};

export interface PathwayLink {
    node: number;               /* The box of the other pathway */
    compound: number;           /* A compound that is in both pathways */
};
