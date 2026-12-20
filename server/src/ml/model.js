import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_CSV_PATH = path.join(__dirname, 'mess_data.csv');

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const LAMBDA_BASE = 1.0;

export function getTemplateCsv() {
  return [
    'no_of_student,day,item_1_name,item_1_cooked,item_1_left_over,item_2_name,item_2_cooked,item_2_left_over,item_3_name,item_3_cooked,item_3_left_over',
    '480,Monday,dal,22.5,2.4,sambar,18.0,1.9,roti,35.0,3.2',
    '510,Saturday,biryani,65.0,12.5,paneer,28.0,4.8,paratha,40.0,7.1',
    '430,Sunday,idli,30.0,5.2,dosa,26.0,4.1,sambar,20.0,3.4',
    '495,Wednesday,rajma,34.0,4.6,pulao,45.0,6.2,dal,21.0,2.8',
    '520,Friday,chole,36.0,6.8,poori,32.0,5.9,upma,24.0,3.5',
    '460,Tuesday,khichdi,29.0,3.1,dal,19.5,2.0,roti,33.0,2.7',
  ].join('\n');
}

export function parseCsvRecords(csvText, minRecords = 20) {
  const lines = String(csvText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) {
    throw new Error('CSV must contain a header row and data rows.');
  }

  const headers = lines[0].split(',').map((h) => h.trim());
  const idxStudents = headers.indexOf('no_of_student');
  const idxDay = headers.indexOf('day');
  if (idxStudents === -1 || idxDay === -1) {
    throw new Error('CSV must include "no_of_student" and "day" columns.');
  }

  const slots = [];
  for (let i = 1; i <= 10; i += 1) {
    const nameIdx = headers.indexOf(`item_${i}_name`);
    const cookedIdx = headers.indexOf(`item_${i}_cooked`);
    const leftoverIdx = headers.indexOf(`item_${i}_left_over`);
    if (nameIdx !== -1 && cookedIdx !== -1 && leftoverIdx !== -1) {
      slots.push({ nameIdx, cookedIdx, leftoverIdx });
    }
  }
  if (!slots.length) {
    throw new Error('CSV must include item_1_name, item_1_cooked, item_1_left_over columns.');
  }

  const records = [];
  for (let r = 1; r < lines.length; r += 1) {
    const cols = lines[r].split(',').map((c) => c.trim());
    const students = Number(cols[idxStudents]);
    const rawDay = cols[idxDay] || '';
    const day = DAYS.find((d) => d.toLowerCase() === rawDay.toLowerCase());
    if (!Number.isFinite(students) || students <= 0 || !day) continue;

    for (const slot of slots) {
      const dish = (cols[slot.nameIdx] || '').toLowerCase();
      const cookedKg = Number(cols[slot.cookedIdx]);
      const leftoverKg = Number(cols[slot.leftoverIdx]);
      if (!dish || !Number.isFinite(cookedKg) || !Number.isFinite(leftoverKg) || cookedKg <= 0) {
        continue;
      }
      if (leftoverKg < 0) continue;
      records.push({ students, day, dish, cookedKg, leftoverKg });
    }
  }

  if (records.length < minRecords) {
    throw new Error(
      `Found ${records.length} valid dish rows; please provide at least ${minRecords} valid dish entries.`,
    );
  }
  return records;
}

// Solve linear system A * x = b via Gaussian elimination with partial pivoting
function solveLinearSystem(A, b) {
  const n = A.length;
  const M = A.map((row, i) => [...row, b[i]]);

  for (let col = 0; col < n; col += 1) {
    let pivot = col;
    for (let row = col + 1; row < n; row += 1) {
      if (Math.abs(M[row][col]) > Math.abs(M[pivot][col])) pivot = row;
    }
    [M[col], M[pivot]] = [M[pivot], M[col]];

    const diag = M[col][col];
    if (Math.abs(diag) < 1e-10) continue;

    for (let j = col; j <= n; j += 1) M[col][j] /= diag;
    for (let row = 0; row < n; row += 1) {
      if (row === col) continue;
      const factor = M[row][col];
      for (let j = col; j <= n; j += 1) M[row][j] -= factor * M[col][j];
    }
  }

  return M.map((row) => row[n]);
}

// Solves: argmin_w ||Xw - y||^2 + lambda * ||w - priorWeights||^2
function fitAnchoredRidge(features, targets, lambda = LAMBDA_BASE, priorWeights = null) {
  const m = features.length;
  const p = features[0].length;
  const XtX = Array.from({ length: p }, () => new Array(p).fill(0));
  const Xty = new Array(p).fill(0);

  for (let i = 0; i < m; i += 1) {
    const x = features[i];
    const y = targets[i];
    for (let j = 0; j < p; j += 1) {
      if (x[j] === 0) continue;
      Xty[j] += x[j] * y;
      for (let k = j; k < p; k += 1) {
        if (x[k] === 0) continue;
        XtX[j][k] += x[j] * x[k];
      }
    }
  }

  for (let j = 0; j < p; j += 1) {
    for (let k = 0; k < j; k += 1) XtX[j][k] = XtX[k][j];
    if (priorWeights) {
      // Anchor EVERY weight (including intercept) toward the pretrained base model
      const prior = priorWeights[j] || 0;
      XtX[j][j] += lambda;
      Xty[j] += lambda * prior;
    } else if (j > 0) {
      XtX[j][j] += lambda;
    }
  }

  return solveLinearSystem(XtX, Xty);
}

function encode(students, day, dish, cookedKg, meta) {
  const ratio = cookedKg / Math.max(students, 1);
  return [
    1,
    students / meta.maxStudents,
    cookedKg / meta.maxCooked,
    ratio * 5,
    ...DAYS.map((d) => (d === day ? 1 : 0)),
    ...meta.dishes.map((name) => (name === dish ? 1 : 0)),
    ...meta.dishes.map((name) => (name === dish ? cookedKg / meta.maxCooked : 0)),
  ];
}

function dot(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i += 1) sum += a[i] * b[i];
  return sum;
}

function computeStats(features, targets, weights) {
  const meanY = targets.reduce((s, v) => s + v, 0) / targets.length;
  let absErr = 0;
  let sqErr = 0;
  let totVar = 0;

  for (let i = 0; i < features.length; i += 1) {
    const pred = Math.max(0, dot(weights, features[i]));
    const err = targets[i] - pred;
    absErr += Math.abs(err);
    sqErr += err * err;
    totVar += (targets[i] - meanY) ** 2;
  }

  return {
    mae: +(absErr / targets.length).toFixed(2),
    rmse: +Math.sqrt(sqErr / targets.length).toFixed(2),
    r2: totVar > 0 ? +(1 - sqErr / totVar).toFixed(3) : 0,
  };
}

function buildDishStats(records) {
  const dishes = [...new Set(records.map((r) => r.dish))].sort();
  const dishStats = {};
  for (const dish of dishes) {
    const subset = records.filter((r) => r.dish === dish);
    const totalCooked = subset.reduce((s, r) => s + r.cookedKg, 0);
    const totalStudents = subset.reduce((s, r) => s + r.students, 0);
    const totalLeftover = subset.reduce((s, r) => s + r.leftoverKg, 0);
    dishStats[dish] = {
      count: subset.length,
      avgCookedKg: +(totalCooked / subset.length).toFixed(2),
      avgLeftoverKg: +(totalLeftover / subset.length).toFixed(2),
      kgPerStudent: totalCooked / Math.max(totalStudents, 1),
      leftoverRate: totalLeftover / Math.max(totalCooked, 1),
    };
  }
  return { dishes, dishStats };
}

function formatDishLabel(dish) {
  return dish.replaceAll('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

let baseModel = null;

export function trainFromCsv(csvText, source = 'mess_data.csv (1,000 hostel mess logs)') {
  const records = parseCsvRecords(csvText, 20);
  const { dishes, dishStats } = buildDishStats(records);
  const maxStudents = Math.max(...records.map((r) => r.students), 1);
  const maxCooked = Math.max(...records.map((r) => r.cookedKg), 1);
  const meta = { dishes, maxStudents, maxCooked };

  const trainX = [];
  const trainY = [];
  const testX = [];
  const testY = [];

  records.forEach((rec, idx) => {
    const x = encode(rec.students, rec.day, rec.dish, rec.cookedKg, meta);
    if (idx % 5 === 0) {
      testX.push(x);
      testY.push(rec.leftoverKg);
    } else {
      trainX.push(x);
      trainY.push(rec.leftoverKg);
    }
  });

  const weights = fitAnchoredRidge(trainX, trainY, LAMBDA_BASE, null);
  const evalMetrics = computeStats(testX, testY, weights);

  baseModel = {
    algorithm: 'Ridge Regression (L2, closed-form OLS)',
    source,
    trainedAt: new Date().toISOString(),
    meta,
    dishStats,
    weights,
    metrics: {
      samples: records.length,
      trainRows: trainX.length,
      testRows: testX.length,
      ...evalMetrics,
    },
  };

  return getModelInfo();
}

export function ensureModel() {
  if (!baseModel) {
    const csv = fs.readFileSync(DEFAULT_CSV_PATH, 'utf8');
    trainFromCsv(csv, 'mess_data.csv (1,000 hostel mess logs)');
  }
  return baseModel;
}

/**
 * Online MAP transfer-learning fine-tune anchored on the pretrained base model weights.
 * Supports incremental appending of new mess logs to previously uploaded records.
 */
export function finetuneForMess(
  csvText,
  { existingRecords = [], mode = 'finetune', strength = 'balanced' } = {},
) {
  const base = ensureModel();
  const newRecords = parseCsvRecords(csvText, 3);
  const combined = mode === 'append' ? [...existingRecords, ...newRecords] : newRecords;

  // Higher lambda pulls weights closer to the pretrained global model (great for small CSVs)
  const lambdaMap = { light: 12, balanced: 4, strong: 1.2 };
  const lambdaFt = lambdaMap[strength] ?? 4;

  // Expand feature space only if this mess has dishes not seen in the base dataset
  const baseDishSet = new Set(base.meta.dishes);
  const extraDishes = [...new Set(combined.map((r) => r.dish))]
    .filter((d) => !baseDishSet.has(d))
    .sort();
  const allDishes = [...base.meta.dishes, ...extraDishes];
  const meta = {
    dishes: allDishes,
    maxStudents: Math.max(base.meta.maxStudents, ...combined.map((r) => r.students)),
    maxCooked: Math.max(base.meta.maxCooked, ...combined.map((r) => r.cookedKg)),
  };

  // Pad prior weights cleanly if new dishes were added
  const p = 4 + DAYS.length + allDishes.length * 2;
  const baseP = base.meta.dishes.length;
  const prior = new Array(p).fill(0);
  for (let i = 0; i < 4 + DAYS.length + baseP; i += 1) {
    prior[i] = base.weights[i] || 0;
  }
  const baseInteractStart = 4 + DAYS.length + baseP;
  const newInteractStart = 4 + DAYS.length + allDishes.length;
  for (let i = 0; i < baseP; i += 1) {
    prior[newInteractStart + i] = base.weights[baseInteractStart + i] || 0;
  }

  // Merge dish stats (mess observations blend into base averages)
  const { dishStats: messDishStats } = buildDishStats(combined);
  const mergedDishStats = { ...base.dishStats };
  for (const [dish, stat] of Object.entries(messDishStats)) {
    const bStat = base.dishStats[dish];
    if (!bStat) {
      mergedDishStats[dish] = stat;
    } else {
      const w = Math.min(0.85, stat.count / (stat.count + 8));
      mergedDishStats[dish] = {
        count: stat.count,
        avgCookedKg: +((1 - w) * bStat.avgCookedKg + w * stat.avgCookedKg).toFixed(2),
        avgLeftoverKg: +((1 - w) * bStat.avgLeftoverKg + w * stat.avgLeftoverKg).toFixed(2),
        kgPerStudent: (1 - w) * bStat.kgPerStudent + w * stat.kgPerStudent,
        leftoverRate: (1 - w) * bStat.leftoverRate + w * stat.leftoverRate,
      };
    }
  }

  // Evaluate before/after fine-tuning (80/20 held-out split when >= 15 rows, else in-sample)
  const useSplit = combined.length >= 15;
  const trainX = [];
  const trainY = [];
  const evalX = [];
  const evalY = [];

  combined.forEach((rec, idx) => {
    const x = encode(rec.students, rec.day, rec.dish, rec.cookedKg, meta);
    if (useSplit && idx % 5 === 0) {
      evalX.push(x);
      evalY.push(rec.leftoverKg);
    } else {
      trainX.push(x);
      trainY.push(rec.leftoverKg);
    }
  });

  const weights = fitAnchoredRidge(trainX, trainY, lambdaFt, prior);
  const xCheck = useSplit ? evalX : trainX;
  const yCheck = useSplit ? evalY : trainY;

  const baseEval = computeStats(xCheck, yCheck, prior);
  const ftEval = computeStats(xCheck, yCheck, weights);

  return {
    weights,
    dishStats: mergedDishStats,
    meta,
    records: combined.slice(-1500),
    recordCount: combined.length,
    metrics: {
      messSamples: combined.length,
      baseMae: baseEval.mae,
      finetunedMae: ftEval.mae,
      maeDelta: +(ftEval.mae - baseEval.mae).toFixed(2),
      r2: ftEval.r2,
      lambdaFt,
      evalSplit: useSplit ? `80/20 held-out (${yCheck.length} rows)` : `in-sample (${yCheck.length} rows)`,
    },
  };
}

export function getModelInfo() {
  const model = ensureModel();
  return {
    algorithm: model.algorithm,
    source: model.source,
    trainedAt: model.trainedAt,
    metrics: model.metrics,
    dishes: model.meta.dishes.map((key) => ({
      key,
      label: formatDishLabel(key),
      avgCookedKg: model.dishStats[key].avgCookedKg,
      leftoverRatePct: +(model.dishStats[key].leftoverRate * 100).toFixed(1),
      samples: model.dishStats[key].count,
    })),
  };
}

export function predictDishes({ students = 500, day = 'Saturday', items } = {}, messModel = null) {
  const base = ensureModel();
  const active = messModel || base;
  const safeStudents = Math.min(5000, Math.max(50, Number(students) || 500));
  const safeDay = DAYS.includes(day) ? day : 'Saturday';

  const targets =
    Array.isArray(items) && items.length
      ? items
      : active.meta.dishes.slice(0, 6).map((dish) => ({ dish }));

  const predictions = targets.map((entry) => {
    const dishKey = String(entry.dish || '').toLowerCase();
    const validDish = active.meta.dishes.includes(dishKey) ? dishKey : active.meta.dishes[0];
    const stat = active.dishStats[validDish] || base.dishStats[base.meta.dishes[0]];

    const cookedKg =
      Number.isFinite(Number(entry.cookedKg)) && Number(entry.cookedKg) > 0
        ? +Number(entry.cookedKg).toFixed(1)
        : +Math.max(2, stat.kgPerStudent * safeStudents).toFixed(1);

    const xActive = encode(safeStudents, safeDay, validDish, cookedKg, active.meta);
    const leftoverKg = +Math.min(cookedKg, Math.max(0.2, dot(active.weights, xActive))).toFixed(1);

    let baseLeftoverKg = leftoverKg;
    if (messModel && base.meta.dishes.includes(validDish)) {
      const xBase = encode(safeStudents, safeDay, validDish, cookedKg, base.meta);
      baseLeftoverKg = +Math.min(cookedKg, Math.max(0.2, dot(base.weights, xBase))).toFixed(1);
    }

    return {
      key: validDish,
      label: formatDishLabel(validDish),
      cookedKg,
      leftoverKg,
      baseLeftoverKg,
      wastePct: +((leftoverKg / Math.max(cookedKg, 0.1)) * 100).toFixed(1),
    };
  });

  const totalLeftoverKg = +predictions.reduce((s, p) => s + p.leftoverKg, 0).toFixed(1);

  return {
    students: safeStudents,
    day: safeDay,
    modelMode: messModel ? 'finetuned' : 'base',
    totalLeftoverKg,
    estimatedMeals: Math.round(totalLeftoverKg * 3),
    items: predictions,
    metrics: messModel ? messModel.metrics : base.metrics,
    algorithm: messModel
      ? 'Online Fine-Tuned Ridge Regression (anchored on base model)'
      : base.algorithm,
  };
}
