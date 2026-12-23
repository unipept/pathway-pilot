/**
 * Signals that KEGG did not send a file, or sent something that is not usable.
 * The terminal error handler checks for this type to render a 502 instead of a
 * 500, so that the caller can tell that KEGG is the problem.
 */
export class KeggError extends Error {
    constructor(
        message: string,
        public readonly status?: number     /* The status code that KEGG answered with */
    ) { super(message); }
}

export default KeggError;
