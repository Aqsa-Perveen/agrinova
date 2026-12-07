import * as reports from './service.js';

export async function create(req, res) {
  res.status(201).json(await reports.createReport(req.user, req.body));
}
