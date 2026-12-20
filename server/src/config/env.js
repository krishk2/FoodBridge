import dotenv from 'dotenv';

dotenv.config();

export const env = {
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/foodbridge',
  jwtSecret: process.env.JWT_SECRET || 'foodbridge-development-secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  memory: process.env.USE_IN_MEMORY_DB === 'true',
};

