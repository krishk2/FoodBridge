import { Router } from 'express';
import { protect, optionalAuth } from '../middleware/auth.js';
import asyncHandler from '../utils/asyncHandler.js';
import AppError from '../utils/AppError.js';
import MessModel from '../models/MessModel.js';
import {
  finetuneForMess,
  getModelInfo,
  getTemplateCsv,
  predictDishes,
  trainFromCsv,
} from '../ml/model.js';

const router = Router();

async function getUserMessModel(user) {
  if (!user?._id) return null;
  return MessModel.findOne({ owner: user._id }).lean();
}

function formatMessSummary(doc) {
  if (!doc) return null;
  return {
    source: doc.source,
    recordCount: doc.recordCount,
    trainedAt: doc.trainedAt,
    metrics: doc.metrics,
    dishes: (doc.meta?.dishes || []).map((key) => ({
      key,
      label: key.replaceAll('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      samples: doc.dishStats?.[key]?.count || 0,
    })),
  };
}

router.get('/template', (_req, res) => {
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="foodbridge_mess_template.csv"');
  res.send(getTemplateCsv());
});

router.get(
  '/info',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const base = getModelInfo();
    const messDoc = await getUserMessModel(req.user);
    res.json({
      ...base,
      finetuned: formatMessSummary(messDoc),
    });
  }),
);

router.get(
  '/predict',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const dishParam = req.query.dish;
    const cookedParam = req.query.cookedKg;
    const items = dishParam
      ? [{ dish: dishParam, cookedKg: cookedParam ? Number(cookedParam) : undefined }]
      : undefined;
    const messDoc = req.query.useBase === 'true' ? null : await getUserMessModel(req.user);
    res.json(
      predictDishes(
        {
          students: req.query.students,
          day: req.query.day,
          items,
        },
        messDoc,
      ),
    );
  }),
);

router.post(
  '/predict',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const messDoc = req.body?.useBase ? null : await getUserMessModel(req.user);
    res.json(
      predictDishes(
        {
          students: req.body?.students,
          day: req.body?.day,
          items: req.body?.items,
        },
        messDoc,
      ),
    );
  }),
);

router.post(
  '/finetune',
  protect,
  asyncHandler(async (req, res) => {
    const csv = req.body?.csv;
    if (!csv || typeof csv !== 'string') {
      throw new AppError('Please provide CSV text in the "csv" field', 400);
    }

    const mode = req.body?.mode === 'append' ? 'append' : 'finetune';
    const strength = ['light', 'balanced', 'strong'].includes(req.body?.strength)
      ? req.body.strength
      : 'balanced';

    const existing = mode === 'append' ? await getUserMessModel(req.user) : null;

    let result;
    try {
      result = finetuneForMess(csv, {
        existingRecords: existing?.records || [],
        mode,
        strength,
      });
    } catch (err) {
      throw new AppError(err.message, 400);
    }

    const source = String(req.body?.source || `${req.user.orgName} CSV`).slice(0, 120);
    const saved = await MessModel.findOneAndUpdate(
      { owner: req.user._id },
      {
        owner: req.user._id,
        source,
        recordCount: result.recordCount,
        weights: result.weights,
        dishStats: result.dishStats,
        meta: result.meta,
        records: result.records,
        metrics: result.metrics,
        trainedAt: new Date(),
      },
      { upsert: true, new: true },
    ).lean();

    res.json({
      message: `Fine-tuned model saved for ${req.user.orgName}`,
      finetuned: formatMessSummary(saved),
      ...getModelInfo(),
    });
  }),
);

router.delete(
  '/finetune',
  protect,
  asyncHandler(async (req, res) => {
    await MessModel.deleteOne({ owner: req.user._id });
    res.json({ message: 'Reset to pretrained base model', finetuned: null });
  }),
);

// Keep /train endpoint for backward compatibility (routes into base retrain)
router.post('/train', protect, (req, res, next) => {
  try {
    const csv = req.body?.csv;
    if (!csv || typeof csv !== 'string') {
      throw new AppError('Please provide CSV text in the "csv" field', 400);
    }
    const info = trainFromCsv(csv, req.body?.source || `${req.user.orgName} CSV`);
    res.json({ message: 'Base model retrained successfully', ...info });
  } catch (err) {
    next(new AppError(err.message, 400));
  }
});

export default router;
