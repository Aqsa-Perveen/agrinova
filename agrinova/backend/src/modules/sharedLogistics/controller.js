import * as sharedLogistics from './service.js';

export async function plans(req, res) {
  res.status(200).json(await sharedLogistics.listPlans(req.user));
}

export async function respond(req, res) {
  res
    .status(200)
    .json(
      await sharedLogistics.respondToPlan(
        req.user,
        req.params.planKey,
        req.body.response,
      ),
    );
}
