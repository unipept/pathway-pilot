import axios from 'axios';

import KeggError from '../errors/KeggError';

const BASE    = 'https://rest.kegg.jp/get/';
const TIMEOUT = 30 * 1000;      /* Without any data, as the largest map can take longer than this */
const PAUSE   = 350;            /* KEGG blocks clients that send more than 3 requests per second */

let nextStart = 0;

const fetchFile = async (file: string, responseType: 'text' | 'arraybuffer') => {
    const start = Math.max(Date.now(), nextStart);
    nextStart = start + PAUSE;
    await new Promise(resolve => setTimeout(resolve, start - Date.now()));

    try {
        return (await axios.get(BASE + file, { responseType, timeout: TIMEOUT })).data;
    } catch (error) {
        throw new KeggError(`No ${file} from KEGG: ${(error as Error).message}`);
    }
};

/**
 * Fetches a text file from the KEGG API
 * 
 * @param file  The file, e.g. map00010/conf
 * @returns     The content of the file
 * @throws      KeggError if KEGG does not send the file
 */
export const fetchText = async (file: string): Promise<string> => {
    return fetchFile(file, 'text');
};

/**
 * Fetches a PNG image from the KEGG API
 * 
 * @param file  The file, e.g. map00010/image2x
 * @returns     The image as a data URL
 * @throws      KeggError if KEGG does not send the file
 */
export const fetchImage = async (file: string): Promise<string> => {
    const image = Buffer.from(await fetchFile(file, 'arraybuffer'));
    return `data:image/png;base64,${image.toString('base64')}`;
};
