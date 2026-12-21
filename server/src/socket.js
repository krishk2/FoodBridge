import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import User from './models/User.js';
import Listing from './models/Listing.js';
import Message from './models/Message.js';
import { env } from './config/env.js';
import { ACCESS_COOKIE, parseCookieHeader } from './utils/jwt.js';

const idOf = (ref) => String(ref?._id ?? ref ?? '');

async function isListingParticipant(listingId, userId) {
  const item = await Listing.findById(listingId).select('donor claimedBy');
  if (!item) return null;
  const allowed = [idOf(item.donor), idOf(item.claimedBy)].filter(Boolean);
  return allowed.includes(String(userId)) ? item : null;
}

export function initSocket(httpServer) {
  const configuredOrigins = env.clientOrigin
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean);
  const io = new Server(httpServer, {
    cors: {
      origin: [...new Set([...configuredOrigins, 'http://localhost:5173', 'http://127.0.0.1:5173'])],
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      const cookies = parseCookieHeader(socket.handshake.headers?.cookie || '');
      const token = socket.handshake.auth?.token || cookies[ACCESS_COOKIE];
      if (!token) return next(new Error('Authentication required'));
      const decoded = jwt.verify(token, env.jwtSecret);
      const user = await User.findById(decoded.id).select('orgName role');
      if (!user) return next(new Error('Account not found'));
      socket.user = user;
      return next();
    } catch {
      return next(new Error('Invalid session token'));
    }
  });

  io.on('connection', (socket) => {
    socket.join(`user:${socket.user._id}`);

    socket.on('chat:join', async (listingId, ack) => {
      try {
        const listing = await isListingParticipant(listingId, socket.user._id);
        if (!listing) {
          ack?.({ ok: false, error: 'Not authorized for this pickup chat' });
          return;
        }
        socket.join(`listing:${listingId}`);
        ack?.({ ok: true });
      } catch {
        ack?.({ ok: false, error: 'Unable to join chat' });
      }
    });

    socket.on('chat:send', async ({ listingId, text } = {}, ack) => {
      try {
        const cleanText = String(text || '').trim().slice(0, 500);
        if (!cleanText) {
          ack?.({ ok: false, error: 'Message cannot be empty' });
          return;
        }
        const listing = await isListingParticipant(listingId, socket.user._id);
        if (!listing) {
          ack?.({ ok: false, error: 'Not authorized to send messages' });
          return;
        }

        const msg = await Message.create({
          listing: listingId,
          sender: socket.user._id,
          text: cleanText,
        });
        await msg.populate('sender', 'orgName role');

        io.to(`listing:${listingId}`).emit('chat:message', msg);

        const peerId =
          idOf(listing.donor) === String(socket.user._id)
            ? idOf(listing.claimedBy)
            : idOf(listing.donor);

        if (peerId) {
          io.to(`user:${peerId}`).emit('chat:notification', {
            listingId,
            senderName: socket.user.orgName,
            text: cleanText,
          });
        }

        ack?.({ ok: true, message: msg });
      } catch {
        ack?.({ ok: false, error: 'Failed to send message' });
      }
    });
  });

  return io;
}
