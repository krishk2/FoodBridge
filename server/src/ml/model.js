import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_CSV_PATH = path.join(__dirname, 'mess_data.csv');

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const LAMBDA = 1.0;

function parseCsvRecords(csvText) {
  const lines = String(csvText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 10) {
    throw new Error('CSV must contain a header and at least 9 data rows.');
  }

  const headers = lines[0].split(',').map((h) => h.trim());
  const idxStudents = headers.indexOf('no_of_student');
  const idxDay = headers.indexOf('day');
  if (idxStudents === -1 || idxDay === -1) {
    throw new Error('CSV must include "no_of_student" and "day" columns.');
  }

  // Auto-detect item_1_*, item_2_*, ... triplets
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
    const day = cols[idxDay];
    if (!Number.isFinite(students) || students <= 0 || !DAYS.includes(day)) continue;

    for (const slot of slots) {
      const dish = (cols[slot.nameIdx] || '').toLowerCase();
      const cookedKg = Number(cols[slot.cookedIdx]);
      const leftoverKg = Number(cols[slot.leftoverIdx]);
      if (!dish || !Number.isFinite(cookedKg) || !Number.isFinite(leftoverKg) || cookedKg <= 0) {
        continue;
      }
      records.push({ students, day, dish, cookedKg, leftoverKg });
    }
  }

  if (records.length < 20) {
    throw new Error('Not enough valid dish rows found in CSV (minimum 20).');
  }
  return records;
}

// Solve linear system A * x = b using Gaussian elimination with partial pivoting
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

function fitRidgeRegression(features, targets, lambda = LAMBDA) {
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
    // Do not regularize bias term at index 0
    if (j > 0) XtX[j][j] += lambda;
  }

  return solveLinearSystem(XtX, Xty);
}

function encode(students, day, dish, cookedKg, meta) {
  const ratio = cookedKg / Math.max(students, 1);
  const vec = [
    1,
    students / meta.maxStudents,
    cookedKg / meta.maxCooked,
    ratio * 5,
    ...DAYS.map((d) => (d === day ? 1 : 0)),
    ...meta.dishes.map((name) => (name === dish ? 1 : 0)),
    // Interaction terms let cookedKg slope differ across dishes
    ...meta.dishes.map((name) => (name === dish ? cookedKg / meta.maxCooked : 0)),
  ];
  return vec;
}

function dot(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i += 1) sum += a[i] * b[i];
  return sum;
}

function formatDishLabel(dish) {
  return dish
    .replaceAll('_', ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

let activeModel = null;

export function trainFromCsv(csvText, source = 'uploaded.csv') {
  const records = parseCsvRecords(csvText);
  const dishes = [...new Set(records.map((r) => r.dish))].sort();
  const maxStudents = Math.max(...records.map((r) => r.students), 1);
  const maxCooked = Math.max(...records.map((r) => r.cookedKg), 1);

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

  const meta = { dishes, maxStudents, maxCooked };

  // Deterministic 80/20 split (every 5th record held out for evaluation)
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

  const weights = fitRidgeRegression(trainX, trainY);

  // Compute out-of-sample metrics on held-out test split
  const meanY = testY.reduce((s, v) => s + v, 0) / testY.length;
  let absErr = 0;
  let sqErr = 0;
  let totVar = 0;

  for (let i = 0; i < testX.length; i += 1) {
    const pred = Math.max(0, dot(weights, testX[i]));
    const err = testY[i] - pred;
    absErr += Math.abs(err);
    sqErr += err * err;
    totVar += (testY[i] - meanY) ** 2;
  }

  const mae = +(absErr / testY.length).toFixed(2);
  const rmse = +Math.sqrt(sqErr / testY.length).toFixed(2);
  const r2 = totVar > 0 ? +(1 - sqErr / totVar).toFixed(3) : 0;

  activeModel = {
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
      mae,
      rmse,
      r2,
    },
  };

  return getModelInfo();
}

export function ensureModel() {
  if (!activeModel) {
    const csv = fs.readFileSync(DEFAULT_CSV_PATH, 'utf8');
    trainFromCsv(csv, 'mess_data.csv (1,000 hostel mess logs)');
  }
  return activeModel;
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

export function predictDishes({ students = 500, day = 'Saturday', items } = {}) {
  const model = ensureModel();
  const safeStudents = Math.min(5000, Math.max(50, Number(students) || 500));
  const safeDay = DAYS.includes(day) ? day : 'Saturday';

  const targets =
    Array.isArray(items) && items.length
      ? items
      : model.meta.dishes.slice(0, 6).map((dish) => ({ dish }));

  const predictions = targets.map((entry) => {
    const dishKey = String(entry.dish || '').toLowerCase();
    const validDish = model.meta.dishes.includes(dishKey) ? dishKey : model.meta.dishes[0];
    const stat = model.dishStats[validDish];
    const cookedKg =
      Number.isFinite(Number(entry.cookedKg)) && Number(entry.cookedKg) > 0
        ? +Number(entry.cookedKg).toFixed(1)
        : +Math.max(2, stat.kgPerStudent * safeStudents).toFixed(1);

    const x = encode(safeStudents, safeDay, validDish, cookedKg, model.meta);
    const rawPred = dot(model.weights, x);
    const leftoverKg = +Math.min(cookedKg, Math.max(0.2, rawPred)).toFixed(1);

    return {
      key: validDish,
      label: formatDishLabel(validDish),
      cookedKg,
      leftoverKg,
      wastePct: +((leftoverKg / Math.max(cookedKg, 0.1)) * 100).toFixed(1),
    };
  });

  const totalLeftoverKg = +predictions.reduce((s, p) => s + p.leftoverKg, 0).toFixed(1);

  return {
    students: safeStudents,
    day: safeDay,
    totalLeftoverKg,
    estimatedMeals: Math.round(totalLeftoverKg * 3),
    items: predictions,
    metrics: model.metrics,
    algorithm: model.algorithm,
  };
}
