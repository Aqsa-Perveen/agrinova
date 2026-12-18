// POST /api/v1/uploads/images — ek image (multipart field `image`) leta hai aur
// re-encoded WebP ka URL wapas deta hai.

import { Router } from 'express';
import multer from 'multer';

import { AppError, badRequest, validationFailed } from '../../lib/errors.js';
import { IMAGE_MAX_BYTES, IMAGE_MIME_TYPES } from '../../lib/storage.js';
import { requireAuth } from '../../middleware/auth.js';
import { uploadLimiter } from '../../middleware/rateLimit.js';
import * as controller from './controller.js';

export const uploadsRouter = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: IMAGE_MAX_BYTES, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (!IMAGE_MIME_TYPES.includes(file.mimetype)) {
      return callback(
        validationFailed({ image: 'Only JPEG, PNG or WebP images are allowed.' }),
      );
    }
    callback(null, true);
  },
});

// multer ki apni errors ko hamare error format mein badalta hai.
function singleImage(req, res, next) {
  upload.single('image')(req, res, (error) => {
    if (!error) return next();

    if (error instanceof multer.MulterError) {
      if (error.code === 'LIMIT_FILE_SIZE') {
        return next(
          new AppError(
            413,
            'PAYLOAD_TOO_LARGE',
            `Image is too large. The maximum size is ${IMAGE_MAX_BYTES / (1024 * 1024)} MB.`,
          ),
        );
      }
      if (error.code === 'LIMIT_UNEXPECTED_FILE') {
        return next(badRequest('Send exactly one image in the "image" field.'));
      }
      return next(badRequest(error.message));
    }

    next(error);
  });
}

uploadsRouter.post('/images', requireAuth, uploadLimiter, singleImage, controller.uploadImage);
