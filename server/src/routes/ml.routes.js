import { Router } from 'express';
import { protect } from '../middleware/auth.js';
import AppError from '../utils/AppError.js';
import { getModelInfo, predictDishes, trainFromCsv } from '../ml/model.js';

const router = Router();

router.get('/info', (_req, res) => {
  res.json(getModelInfo());
});

router.get('/predict', (req, res) => {
  const dishParam = req.query.dish;
  const cookedParam = req.query.cookedKg;
  const items = dishParam
    ? [{ dish: dishParam, cookedKg: cookedParam ? Number(cookedParam) : undefined }]
    : undefined;
  res.json(
    predictDishes({
      students: req.query.students,
      day: req.query.day,
      items,
    }),
  );
});

router.post('/predict', (req, res) => {
  res.json(
    predictDishes({
      students: req.body?.students,
      day: req.body?.day,
      items: req.body?.items,
    }),
  );
});

router.post('/train', protect, (req, res, next) => {
  try {
    const csv = req.body?.csv;
    if (!csv || typeof csv !== 'string') {
      throw new AppError('Please provide CSV text in the "csv" field', 400);
    }
    const info = trainFromCsv(csv, req.body?.source || `${req.user.orgName} CSV`);
    res.json({ message: 'Model retrained successfully', ...info });
  } catch (err) {
    next(new AppError(err.message, 400));
  }
});

export default router;
