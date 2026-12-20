import mongoose from 'mongoose';
import { env } from './env.js';

let memoryServer;

export async function connectDB() {
  let uri = env.mongoUri;
  if (env.memory) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri();
    console.log('Connected to in-memory MongoDB (demo mode)');
  } else {
    const safeLabel = uri.replace(/\/\/([^:@]+):([^@]+)@/, '//***:***@');
    console.log(`Connecting to MongoDB: ${safeLabel}`);
  }

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  if (!env.memory) {
    console.log(`MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name}`);
  }
}

export async function closeDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

