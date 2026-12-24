import axios, { AxiosError } from 'axios';

import KeggError from '../errors/KeggError';

const BASE     = 'https://rest.kegg.jp/get/';
const TIMEOUT  = 30 * 1000;     /* Without any data, as the largest map can take longer than this */
const PAUSE    = 350;           /* KEGG blocks clients that send more than 3 requests per second */
const MAX_WAIT = 60 * 1000;     /* Otherwise one client that asks for all maps makes the others wait */
const MAX_KEPT = 200;           /* The images of 200 maps take about 100 MB */

let nextStart = 0;

const fetchFile = async (file: string, responseType: 'text' | 'arraybuffer') => {
    const start = Math.max(Date.now(), nextStart);

    if (start - Date.now() > MAX_WAIT) {
        throw new KeggError(`No ${file} from KEGG: too many requests are waiting`);
    }

    nextStart = start + PAUSE;
    await new Promise(resolve => setTimeout(resolve, start - Date.now()));

    try {
        return (await axios.get(BASE + file, { responseType, timeout: TIMEOUT })).data;
    } catch (error) {
        const { message, response } = error as AxiosError;
        throw new KeggError(`No ${file} from KEGG: ${message}`, response?.status);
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
 * @throws      KeggError if KEGG does not send the file, or something that is not an image
 */
export const fetchImage = async (file: string): Promise<string> => {
    const image = Buffer.from(await fetchFile(file, 'arraybuffer')).toString('base64');

    // Every PNG image starts like this in base64, so without it KEGG sent something else
    if (!image.startsWith('iVBORw0KGgo')) {
        throw new KeggError(`No image in ${file} from KEGG`);
    }

    return `data:image/png;base64,${image}`;
};

/**
 * Keeps the results of a function that fetches from KEGG, as KEGG takes seconds to
 * answer and can be down. They are kept until the server restarts, which is also
 * when the mapping tables are read again.
 * 
 * @param load  The function that gets the result for an id
 * @returns     The same function, which calls load only for an id that is not kept
 */
export const keep = <T>(load: (id: string) => Promise<T>) => {
    const kept = new Map<string, Promise<T>>();

    return (id: string): Promise<T> => {
        let result = kept.get(id);

        if (!result) {
            result = load(id);
            // Try again the next time
            result.catch(() => kept.delete(id));
        }

        // Move the id to the end, so that the first one is the least recently used
        kept.delete(id);
        kept.set(id, result);

        if (kept.size > MAX_KEPT) {
            kept.delete(kept.keys().next().value!);
        }

        return result;
    };
};
