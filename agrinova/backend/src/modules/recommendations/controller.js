import * as recommendations from './service.js';

export async function create(req, res) {
  res.status(201).json(await recommendations.recommend(req.user, req.body));
}

export async function mine(req, res) {
  res
    .status(200)
    .json(await recommendations.history(req.user, req.validatedQuery));
}

export async function modelInfo(req, res) {
  res.status(200).json(await recommendations.modelInfo());
}
