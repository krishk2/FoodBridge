import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Router } from 'express';
import multer from 'multer';
import { v2 as cloudinary } from 'cloudinary';
import { protect } from '../middleware/auth.js';
import AppError from '../utils/AppError.js';
import { env } from '../config/env.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOCAL_UPLOADS_DIR = path.resolve(__dirname, '../../uploads');

const ALLOWED_TYPES = new Map([
  ['image/jpeg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_TYPES.has(file.mimetype)) {
      cb(new AppError('Only JPEG, PNG, or WebP images under 5 MB are allowed', 400));
      return;
    }
    cb(null, true);
  },
});

const hasCloudinary = Boolean(
  env.cloudinaryCloudName && env.cloudinaryApiKey && env.cloudinaryApiSecret,
);

if (hasCloudinary) {
  cloudinary.config({
    cloud_name: env.cloudinaryCloudName,
    api_key: env.cloudinaryApiKey,
    api_secret: env.cloudinaryApiSecret,
  });
}

function uploadToCloudinary(buffer) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: 'foodbridge/meals', resource_type: 'image' },
      (err, result) => {
        if (err) reject(err);
        else resolve(result);
      },
    );
    stream.end(buffer);
  });
}

const router = Router();

router.post('/', protect, upload.single('image'), async (req, res, next) => {
  try {
    if (!req.file) {
      throw new AppError('Please select an image file to upload', 400);
    }

    if (hasCloudinary) {
      const result = await uploadToCloudinary(req.file.buffer);
      res.status(201).json({ url: result.secure_url, provider: 'cloudinary' });
      return;
    }

    fs.mkdirSync(LOCAL_UPLOADS_DIR, { recursive: true });
    const ext = ALLOWED_TYPES.get(req.file.mimetype) || '.jpg';
    const filename = `${crypto.randomUUID()}${ext}`;
    fs.writeFileSync(path.join(LOCAL_UPLOADS_DIR, filename), req.file.buffer);

    res.status(201).json({ url: `/uploads/${filename}`, provider: 'local' });
  } catch (err) {
    next(err);
  }
});

export { LOCAL_UPLOADS_DIR };
export default router;
