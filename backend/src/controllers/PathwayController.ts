import { Request, Response } from "express";

import { findPathway, findPathwaySteps } from "../services/PathwayService";

/**
 * Get pathway by pathwayId
 * 
 * @param req The request (params: pathwayId)
 * @param res The response
 * @returns   The resulting pathway
 */
export const getPathway = async (req: Request<{ pathwayId: string }>, res: Response) => {
    const pathway = await findPathway(req.params.pathwayId);
    return res.status(200).json(pathway);
}

/**
 * Get the steps of a pathway by pathwayId
 * 
 * @param req The request (params: pathwayId)
 * @param res The response
 * @returns   The resulting steps
 */
export const getPathwaySteps = async (req: Request<{ pathwayId: string }>, res: Response) => {
    const steps = await findPathwaySteps(req.params.pathwayId);
    return res.status(200).json(steps);
}
