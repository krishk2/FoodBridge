import { beforeAll, afterAll, beforeEach, describe, it, expect } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../app.js';
import User from '../models/User.js';
import Listing from '../models/Listing.js';
import AuthToken from '../models/AuthToken.js';
import { hashToken, randomOpaqueToken } from '../utils/jwt.js';

let mongo;
let app;
let donor;
let recipient;
let otherUser;
let dt;
let rt;
let ot;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  app = createApp();
}, 30000);

afterAll(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

beforeEach(async () => {
  await User.deleteMany();
  await Listing.deleteMany();

  donor = (
    await request(app).post('/api/auth/register').send({
      orgName: 'Donor Place',
      email: 'd@test.com',
      password: 'password123',
      role: 'donor',
      city: 'Portland',
      address: '1 Main',
      phone: '123456',
    })
  ).body;

  recipient = (
    await request(app).post('/api/auth/register').send({
      orgName: 'Shelter Place',
      email: 'r@test.com',
      password: 'password123',
      role: 'recipient',
      city: 'Portland',
      address: '2 Main',
      phone: '123456',
    })
  ).body;

  otherUser = (
    await request(app).post('/api/auth/register').send({
      orgName: 'Other Kitchen',
      email: 'o@test.com',
      password: 'password123',
      role: 'donor',
      city: 'Seattle',
      address: '3 Pine',
      phone: '999999',
    })
  ).body;

  dt = donor.token;
  rt = recipient.token;
  ot = otherUser.token;

  await User.updateMany({}, { emailVerified: true });
}, 60000);

const body = (overrides = {}) => ({
  title: 'Fresh bread surplus',
  description: 'A dozen fresh loaves available today',
  category: 'bakery',
  dietaryTags: ['vegan'],
  quantity: 12,
  unit: 'loaves',
  estimatedMeals: 12,
  pickupLocation: '1 Main',
  city: 'Portland',
  pickupWindowStart: new Date(Date.now() + 3600000),
  pickupWindowEnd: new Date(Date.now() + 7200000),
  expiresAt: new Date(Date.now() + 86400000),
  ...overrides,
});

describe('FoodBridge API', () => {
  it('health check responds', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('registers, rejects duplicates, logs in and returns current user', async () => {
    const dup = await request(app).post('/api/auth/register').send({
      orgName: 'Again',
      email: 'd@test.com',
      password: 'password123',
      role: 'donor',
      city: 'Portland',
      address: 'Another street',
      phone: '123456',
    });
    expect(dup.status).toBe(409);

    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'd@test.com', password: 'password123' });
    expect(login.status).toBe(200);

    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${dt}`);
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe('d@test.com');
  });

  it('validates auth input and listing pickup windows', async () => {
    expect((await request(app).post('/api/auth/register').send({ email: 'bad' })).status).toBe(400);

    const badWindow = await request(app)
      .post('/api/listings')
      .set('Authorization', `Bearer ${dt}`)
      .send(
        body({
          pickupWindowStart: new Date(Date.now() + 7200000),
          pickupWindowEnd: new Date(Date.now() + 3600000),
        }),
      );
    expect(badWindow.status).toBe(400);
  });

  it('supports create, filters, safe regex search, pagination, and hides expired listings', async () => {
    const created = await request(app)
      .post('/api/listings')
      .set('Authorization', `Bearer ${dt}`)
      .send(body());
    expect(created.status).toBe(201);

    await Listing.create({
      ...body({
        title: 'Expired buns',
        expiresAt: new Date(Date.now() - 3600000),
      }),
      donor: donor.user._id,
    });

    expect(
      (await request(app).post('/api/listings').set('Authorization', `Bearer ${rt}`).send(body()))
        .status,
    ).toBe(403);

    const items = await request(app).get('/api/listings?city=portland&category=bakery&page=1&limit=1');
    expect(items.body.total).toBe(1);
    expect(items.body.items[0].title).toBe('Fresh bread surplus');

    const regexSafe = await request(app).get('/api/listings?city=portland(.*');
    expect(regexSafe.status).toBe(200);
    expect(regexSafe.body.total).toBe(0);
  });

  it('runs full claim, privacy, release, handoff completion, and personal stats flow', async () => {
    const created = await request(app)
      .post('/api/listings')
      .set('Authorization', `Bearer ${dt}`)
      .send(body());
    const id = created.body.listing._id;

    const claim1 = await request(app)
      .post(`/api/listings/${id}/claim`)
      .set('Authorization', `Bearer ${rt}`);
    expect(claim1.status).toBe(200);
    expect(claim1.body.listing.pickupCode).toHaveLength(6);

    const publicView = await request(app).get(`/api/listings/${id}`);
    expect(publicView.body.listing.pickupCode).toBeUndefined();

    const strangerView = await request(app)
      .get(`/api/listings/${id}`)
      .set('Authorization', `Bearer ${ot}`);
    expect(strangerView.body.listing.pickupCode).toBeUndefined();

    const donorView = await request(app)
      .get(`/api/listings/${id}`)
      .set('Authorization', `Bearer ${dt}`);
    expect(donorView.body.listing.pickupCode).toBe(claim1.body.listing.pickupCode);

    const release = await request(app)
      .post(`/api/listings/${id}/cancel-claim`)
      .set('Authorization', `Bearer ${rt}`);
    expect(release.status).toBe(200);
    expect(release.body.listing.status).toBe('available');

    const claim2 = await request(app)
      .post(`/api/listings/${id}/claim`)
      .set('Authorization', `Bearer ${rt}`);
    const code = claim2.body.listing.pickupCode;

    const badComplete = await request(app)
      .post(`/api/listings/${id}/complete`)
      .set('Authorization', `Bearer ${dt}`)
      .send({ pickupCode: 'WRONG1' });
    expect(badComplete.status).toBe(400);

    const completed = await request(app)
      .post(`/api/listings/${id}/complete`)
      .set('Authorization', `Bearer ${dt}`)
      .send({ pickupCode: code.toLowerCase() });
    expect(completed.status).toBe(200);
    expect(completed.body.listing.status).toBe('completed');

    const donorStats = await request(app).get('/api/stats/me').set('Authorization', `Bearer ${dt}`);
    expect(donorStats.body.count).toBe(1);
    expect(donorStats.body.meals).toBe(12);
    expect(donorStats.body.co2ePreventedKg).toBe(15);

    const recipientStats = await request(app)
      .get('/api/stats/me')
      .set('Authorization', `Bearer ${rt}`);
    expect(recipientStats.body.count).toBe(1);
    expect(recipientStats.body.meals).toBe(12);
  });

  it('scopes mine=true listings to the authenticated user and protects edit/cancel ownership', async () => {
    const mine = (
      await request(app).post('/api/listings').set('Authorization', `Bearer ${dt}`).send(body())
    ).body.listing;

    await request(app)
      .post('/api/listings')
      .set('Authorization', `Bearer ${ot}`)
      .send(body({ title: 'Other donor soup', city: 'Seattle' }));

    const unauthMine = await request(app).get('/api/listings?mine=true');
    expect(unauthMine.status).toBe(401);

    const donorMine = await request(app)
      .get('/api/listings?mine=true&status=all')
      .set('Authorization', `Bearer ${dt}`);
    expect(donorMine.body.total).toBe(1);
    expect(donorMine.body.items[0].title).toBe('Fresh bread surplus');

    const forbiddenEdit = await request(app)
      .patch(`/api/listings/${mine._id}`)
      .set('Authorization', `Bearer ${ot}`)
      .send({ title: 'Hijack attempt' });
    expect(forbiddenEdit.status).toBe(404);

    const updated = await request(app)
      .patch(`/api/listings/${mine._id}`)
      .set('Authorization', `Bearer ${dt}`)
      .send({ title: 'Warm sourdough surplus' });
    expect(updated.status).toBe(200);
    expect(updated.body.listing.title).toBe('Warm sourdough surplus');

    const cancelled = await request(app)
      .post(`/api/listings/${mine._id}/cancel`)
      .set('Authorization', `Bearer ${dt}`);
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.listing.status).toBe('cancelled');
  });

  it('aggregates community stats', async () => {
    await Listing.create({ ...body(), donor: donor.user._id, status: 'completed' });
    const res = await request(app).get('/api/stats');
    expect(res.body.estimatedMealsSaved).toBe(12);
    expect(res.body.co2ePreventedKg).toBe(15);
  });

  it('estimates mess surplus and protects pickup chat', async () => {
    const pred = await request(app).get('/api/stats/predict?students=600&day=Sunday');
    expect(pred.status).toBe(200);
    expect(pred.body.totalLeftoverKg).toBeGreaterThan(0);
    expect(pred.body.items.length).toBeGreaterThanOrEqual(4);

    const created = await request(app)
      .post('/api/listings')
      .set('Authorization', `Bearer ${dt}`)
      .send(body({ foodType: 'veg', mealSlot: 'dinner' }));
    const id = created.body.listing._id;

    await request(app).post(`/api/listings/${id}/claim`).set('Authorization', `Bearer ${rt}`);

    const blocked = await request(app)
      .get(`/api/listings/${id}/messages`)
      .set('Authorization', `Bearer ${ot}`);
    expect(blocked.status).toBe(403);

    const sent = await request(app)
      .post(`/api/listings/${id}/messages`)
      .set('Authorization', `Bearer ${rt}`)
      .send({ text: 'Namaste, arriving in 15 mins' });
    expect(sent.status).toBe(201);

    const list = await request(app)
      .get(`/api/listings/${id}/messages`)
      .set('Authorization', `Bearer ${dt}`);
    expect(list.status).toBe(200);
    expect(list.body.messages).toHaveLength(1);
  });

  it('exposes auth config, handles unconfigured Google OAuth, and stores meal images', async () => {
    const cfg = await request(app).get('/api/auth/config');
    expect(cfg.status).toBe(200);
    expect(cfg.body).toHaveProperty('googleClientId');

    const oauth = await request(app)
      .post('/api/auth/google')
      .send({ idToken: 'fake-google-id-token-123456', role: 'recipient' });
    expect([401, 503]).toContain(oauth.status);

    const created = await request(app)
      .post('/api/listings')
      .set('Authorization', `Bearer ${dt}`)
      .send(body({ imageUrl: '/images/pappu-rice.jpg', location: { lat: 17.4401, lng: 78.3489 } }));
    expect(created.status).toBe(201);
    expect(created.body.listing.imageUrl).toBe('/images/pappu-rice.jpg');
    expect(created.body.listing.location.lat).toBe(17.4401);
  });

  it('serves real Ridge regression ML metrics and dish predictions', async () => {
    const info = await request(app).get('/api/ml/info');
    expect(info.status).toBe(200);
    expect(info.body.metrics.samples).toBe(3000);
    expect(info.body.metrics.r2).toBeGreaterThan(0.5);

    const pred = await request(app)
      .post('/api/ml/predict')
      .send({ students: 600, day: 'Saturday', items: [{ dish: 'biryani', cookedKg: 50 }] });
    expect(pred.status).toBe(200);
    expect(pred.body.items[0].key).toBe('biryani');
    expect(pred.body.items[0].leftoverKg).toBeGreaterThan(0);
    expect(pred.body.metrics.mae).toBeGreaterThan(0);
  });

  it('supports downloadable CSV template and isolated per-mess online fine-tuning', async () => {
    const tpl = await request(app).get('/api/ml/template');
    expect(tpl.status).toBe(200);
    expect(tpl.text).toContain('no_of_student,day,item_1_name');

    const messCsv = [
      'no_of_student,day,item_1_name,item_1_cooked,item_1_left_over,item_2_name,item_2_cooked,item_2_left_over',
      '450,Monday,dal,20,6.5,pesarattu,18,5.0',
      '460,Tuesday,dal,22,7.1,pesarattu,20,5.6',
      '470,Wednesday,dal,21,6.8,pesarattu,19,5.2',
      '480,Thursday,dal,24,7.8,pesarattu,21,6.0',
    ].join('\n');

    const ft = await request(app)
      .post('/api/ml/finetune')
      .set('Authorization', `Bearer ${dt}`)
      .send({ csv: messCsv, source: 'my_mess.csv', strength: 'strong' });
    expect(ft.status).toBe(200);
    expect(ft.body.finetuned.recordCount).toBe(8);
    expect(ft.body.finetuned.metrics.finetunedMae).toBeLessThanOrEqual(
      ft.body.finetuned.metrics.baseMae,
    );

    // Donor gets their fine-tuned model (including custom dish "pesarattu")
    const donorPred = await request(app)
      .post('/api/ml/predict')
      .set('Authorization', `Bearer ${dt}`)
      .send({ students: 460, day: 'Tuesday', items: [{ dish: 'pesarattu', cookedKg: 20 }] });
    expect(donorPred.body.modelMode).toBe('finetuned');
    expect(donorPred.body.items[0].key).toBe('pesarattu');

    // Another mess still gets the untouched base model
    const otherPred = await request(app)
      .post('/api/ml/predict')
      .set('Authorization', `Bearer ${ot}`)
      .send({ students: 460, day: 'Tuesday', items: [{ dish: 'dal', cookedKg: 20 }] });
    expect(otherPred.body.modelMode).toBe('base');

    // Append mode accumulates rows incrementally
    const appended = await request(app)
      .post('/api/ml/finetune')
      .set('Authorization', `Bearer ${dt}`)
      .send({ csv: messCsv, mode: 'append', strength: 'balanced' });
    expect(appended.status).toBe(200);
    expect(appended.body.finetuned.recordCount).toBe(16);

    // Reset restores base model cleanly
    const reset = await request(app)
      .delete('/api/ml/finetune')
      .set('Authorization', `Bearer ${dt}`);
    expect(reset.status).toBe(200);

    const afterReset = await request(app)
      .post('/api/ml/predict')
      .set('Authorization', `Bearer ${dt}`)
      .send({ students: 460, day: 'Tuesday', items: [{ dish: 'dal', cookedKg: 20 }] });
    expect(afterReset.body.modelMode).toBe('base');
  });

  it('enforces httpOnly cookie refresh rotation, email verification, and password reset', async () => {
    const agent = request.agent(app);
    const reg = await agent.post('/api/auth/register').send({
      orgName: 'New Hostel Mess',
      email: 'verify@test.com',
      password: 'password123',
      role: 'donor',
      city: 'Hyderabad',
      address: 'Block Z',
      phone: '9848000000',
    });
    expect(reg.status).toBe(201);
    const cookies = reg.headers['set-cookie'] || [];
    expect(cookies.some((c) => c.startsWith('fb_access=') && /HttpOnly/i.test(c))).toBe(true);
    expect(cookies.some((c) => c.startsWith('fb_refresh=') && /HttpOnly/i.test(c))).toBe(true);

    // Cookie auth works without Authorization header
    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.user.emailVerified).toBe(false);

    // Unverified mess cannot post listings yet
    const blocked = await agent.post('/api/listings').send(body());
    expect(blocked.status).toBe(403);

    // Verify email using single-use hashed token
    const rawVerify = randomOpaqueToken();
    await AuthToken.create({
      user: reg.body.user._id,
      type: 'verify_email',
      tokenHash: hashToken(rawVerify),
      expiresAt: new Date(Date.now() + 3600000),
    });
    const verified = await agent.post('/api/auth/verify-email').send({ token: rawVerify });
    expect(verified.status).toBe(200);
    expect(verified.body.user.emailVerified).toBe(true);

    // Now verified mess can post!
    const created = await agent.post('/api/listings').send(body());
    expect(created.status).toBe(201);

    // Refresh token rotation succeeds and old cookie is invalidated
    const oldRefresh = cookies.find((c) => c.startsWith('fb_refresh=')).split(';')[0];
    const rotated = await request(app).post('/api/auth/refresh').set('Cookie', oldRefresh);
    expect(rotated.status).toBe(200);
    const replay = await request(app).post('/api/auth/refresh').set('Cookie', oldRefresh);
    expect(replay.status).toBe(401);

    // Forgot & reset password flow (single-use)
    const forgot = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'verify@test.com' });
    expect(forgot.status).toBe(200);

    const rawReset = randomOpaqueToken();
    await AuthToken.create({
      user: reg.body.user._id,
      type: 'reset_password',
      tokenHash: hashToken(rawReset),
      expiresAt: new Date(Date.now() + 3600000),
    });
    const reset = await request(app)
      .post('/api/auth/reset-password')
      .send({ token: rawReset, password: 'newPassword456' });
    expect(reset.status).toBe(200);

    const reuse = await request(app)
      .post('/api/auth/reset-password')
      .send({ token: rawReset, password: 'anotherPassword789' });
    expect(reuse.status).toBe(400);

    const loginNew = await request(app)
      .post('/api/auth/login')
      .send({ email: 'verify@test.com', password: 'newPassword456' });
    expect(loginNew.status).toBe(200);
  }, 20000);

  it('handles multipart image uploads with MIME check and exposes push config', async () => {
    const pushCfg = await request(app).get('/api/push/config');
    expect(pushCfg.status).toBe(200);
    expect(pushCfg.body).toHaveProperty('enabled');

    const bad = await request(app)
      .post('/api/uploads')
      .set('Authorization', `Bearer ${dt}`)
      .attach('image', Buffer.from('not an image'), {
        filename: 'test.txt',
        contentType: 'text/plain',
      });
    expect(bad.status).toBe(400);

    // Minimal valid 1x1 PNG buffer
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64',
    );
    const ok = await request(app)
      .post('/api/uploads')
      .set('Authorization', `Bearer ${dt}`)
      .attach('image', png, { filename: 'meal.png', contentType: 'image/png' });
    expect(ok.status).toBe(201);
    expect(ok.body.url).toMatch(/^(\/uploads\/|https:\/\/res\.cloudinary\.com\/)/);
  });
});
