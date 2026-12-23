import KeggError from '../errors/KeggError';
import { Pathway } from '../models/Pathway';
import { parseConf } from '../parsers/ConfParser';
import { fetchImage, fetchText } from './KeggService';
import { findPathwayMapping } from './MappingService';

/**
 * Gets the image of a pathway and the nodes on it from the KEGG API
 * 
 * @param pathwayId The pathway id to get the information from
 * @returns         The Pathway object
 * @throws          NotFoundError if there is no such pathway, KeggError if KEGG does not send it
 */
export const findPathway = async (pathwayId: string): Promise<Pathway> => {
    await findPathwayMapping(pathwayId);

    const [ conf, image ] = await Promise.all([
        fetchText(`${pathwayId}/conf`),
        fetchImage(`${pathwayId}/image2x`)
    ]);

    const nodes = parseConf(conf);

    // Every map has nodes, so without them KEGG sent something else
    if (nodes.length === 0) {
        throw new KeggError(`No nodes in ${pathwayId}/conf from KEGG`);
    }

    return { image, nodes };
};
