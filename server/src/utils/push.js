import * as webpush from 'web-push';
import PushSubscription from '../models/PushSubscription.js';
import { env } from '../config/env.js';

let configured = false;

export function isPushConfigured() {
  if (configured) return true;
  if (!env.vapidPublicKey || !env.vapidPrivateKey) return false;
  webpush.setVapidDetails(env.vapidSubject, env.vapidPublicKey, env.vapidPrivateKey);
  configured = true;
  return true;
}

export async function notifyUserByPush(userId, payload) {
  if (!isPushConfigured() || !userId) return;
  const subs = await PushSubscription.find({ user: userId }).lean();
  await Promise.all(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: sub.keys },
          JSON.stringify(payload),
        );
      } catch (err) {
        if (err.statusCode === 404 || err.statusCode === 410) {
          await PushSubscription.deleteOne({ _id: sub._id });
        }
      }
    }),
  );
}

export async function notifyAllUsersByPush(userIds, payload) {
  if (!isPushConfigured() || !userIds?.length) return;
  await Promise.all(userIds.map((id) => notifyUserByPush(id, payload)));
}
