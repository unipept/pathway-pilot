import { HTMLElement, parse } from 'node-html-parser';

import { PathwayLink, PathwayStep } from '../models/PathwaySteps';

/**
 * Reads the KGML file of a map, which has the steps and the links to other maps. It has its own
 * ids for the boxes and compounds, but the same places as the conf file of the map.
 * 
 * @param kgml      The content of the KGML file
 * @param places    The places of the shapes in the conf file
 * @returns         The steps and the links, with the index of a shape for every node
 */
export const parseKgml = (kgml: string, places: string[]): { steps: PathwayStep[], links: PathwayLink[] } => {
    const root = parse(kgml);
    const shapeAt = new Map(places.map((place, index) => [ place, index ]));

    const entries = new Map(root.querySelectorAll('entry').map(entry => [ entry.id, {
        isMap: entry.getAttribute('type') === 'map',
        nodes: entry
            .querySelectorAll('graphics')
            .map(graphics => shapeAt.get(placeOf(graphics)))
            .filter(node => node !== undefined)
    } ]));

    const nodesOf = (id: string = '') => entries.get(id)?.nodes ?? [];

    const steps = root
        .querySelectorAll('reaction')
        .map((reaction): PathwayStep => ({
            nodes: nodesOf(reaction.id),
            substrates: reaction.querySelectorAll('substrate').flatMap(({ id }) => nodesOf(id)),
            products: reaction.querySelectorAll('product').flatMap(({ id }) => nodesOf(id)),
            direction: reaction.getAttribute('type') === 'reversible' ? 'both' : 'forward'
        }))
        // The files can be of different versions, and then a step can be missing on the image
        .filter(step => step.nodes.length && step.substrates.length && step.products.length);

    // There is a relation for every box next to the compound, so the same link can be there twice
    const links = new Map<string, PathwayLink>();

    for (const relation of root.querySelectorAll('relation[type=maplink]')) {
        const maps = [ relation.getAttribute('entry1'), relation.getAttribute('entry2') ]
            .filter(id => entries.get(id ?? '')?.isMap)
            .flatMap(id => nodesOf(id));
        const compounds = relation
            .querySelectorAll('subtype')
            .flatMap(subtype => nodesOf(subtype.getAttribute('value')));

        for (const node of maps) {
            for (const compound of compounds) {
                links.set(`${node},${compound}`, { node, compound });
            }
        }
    }

    return { steps, links: [ ...links.values() ] };
};

/* The points of a line, or the center of another shape */
const placeOf = (graphics: HTMLElement): string => {
    return graphics.getAttribute('coords') ?? `${graphics.getAttribute('x')},${graphics.getAttribute('y')}`;
};
