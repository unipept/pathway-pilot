import KeggError from '../errors/KeggError';
import { Pathway } from '../models/Pathway';
import { PathwaySteps } from '../models/PathwaySteps';
import { parseConf } from '../parsers/ConfParser';
import { parseKgml } from '../parsers/KgmlParser';
import { fetchImage, fetchText, keep } from './KeggService';
import { findPathwayMapping } from './MappingService';
import { findMissingSteps } from './StepFinder';

/**
 * Gets the image of a pathway and the nodes on it from the KEGG API
 * 
 * @param pathwayId The pathway id to get the information from
 * @returns         The Pathway object
 * @throws          NotFoundError if there is no such pathway, KeggError if KEGG does not send it
 */
export const findPathway = async (pathwayId: string): Promise<Pathway> => {
    await findPathwayMapping(pathwayId);

    const [ shapes, image ] = await Promise.all([
        findShapes(pathwayId),
        findImage(pathwayId)
    ]);

    return { image, nodes: shapes.map(shape => shape.node) };
};

/**
 * Gets the steps between the compounds of a pathway from the KEGG API
 * 
 * @param pathwayId The pathway id to get the steps from
 * @returns         The PathwaySteps object
 * @throws          NotFoundError if there is no such pathway, KeggError if KEGG does not send it
 */
export const findPathwaySteps = async (pathwayId: string): Promise<PathwaySteps> => {
    await findPathwayMapping(pathwayId);

    return findSteps(pathwayId);
};

const findImage = keep((pathwayId: string) => fetchImage(`${pathwayId}/image2x`));

const findShapes = keep(async (pathwayId: string) => {
    const shapes = parseConf(await fetchText(`${pathwayId}/conf`));

    // Every map has nodes, so without them KEGG sent something else
    if (shapes.length === 0) {
        throw new KeggError(`No nodes in ${pathwayId}/conf from KEGG`);
    }

    return shapes;
});

const findSteps = keep(async (pathwayId: string): Promise<PathwaySteps> => {
    const [ shapes, kgml ] = await Promise.all([
        findShapes(pathwayId),
        fetchKgml(pathwayId)
    ]);

    const nodes = shapes.map(shape => shape.node);
    const places = shapes.map(shape => shape.place);
    const { steps, links } = parseKgml(kgml, places);

    return { nodes, steps: [ ...steps, ...findMissingSteps(steps, nodes) ], links };
});

/**
 * Fetches the KGML file with the reactions of a map. KEGG also has one with the EC numbers (ec
 * instead of rn), but that has fewer steps and the EC numbers are already in the conf file.
 */
const fetchKgml = (pathwayId: string) => fetchText(`${pathwayId.replace('map', 'rn')}/kgml`).then(kgml => {
    // Every KGML file has a pathway, so without it KEGG sent something else
    if (!kgml.includes('<pathway')) {
        throw new KeggError(`No pathway in the KGML file of ${pathwayId} from KEGG`);
    }

    return kgml;
}).catch(error => {
    // A map without reactions, such as a signalling pathway, has no such file
    if (error.status === 404) {
        return '';
    }

    throw error;
});
