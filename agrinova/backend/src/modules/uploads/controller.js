import { badRequest } from '../../lib/errors.js';
import { saveImage } from '../../lib/storage.js';

export async function uploadImage(req, res) {
  if (!req.file) {
    throw badRequest('Attach one image in the "image" field.');
  }

  const image = await saveImage(req.file.buffer);
  res.status(201).json(image);
}
