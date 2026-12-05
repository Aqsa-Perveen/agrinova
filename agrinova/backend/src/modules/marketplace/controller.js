import * as marketplace from './service.js';

export async function list(req, res) {
  res.status(200).json(await marketplace.searchListings(req.validatedQuery));
}

export async function detail(req, res) {
  res.status(200).json(await marketplace.getListing(req.params.id, req.user));
}

export async function stats(_req, res) {
  res.status(200).json(await marketplace.marketplaceStats());
}
