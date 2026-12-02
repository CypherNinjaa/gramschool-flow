import { app } from '../src/app.js';
import { connectDB } from '../src/config/db.js';
import { logger } from '../src/config/logger.js';

/**
 * Vercel serverless entry point: ensures cached MongoDB connection before delegating to Express.
 * @param {import('http').IncomingMessage} req
 * @param {import('http').ServerResponse} res
 */
export default async function handler(req, res) {
  try {
    await connectDB();
    return app(req, res);
  } catch (err) {
    logger.error({ err }, 'Serverless database connection failed');
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(
      JSON.stringify({
        error: 'Database unavailable',
        message: {
          en: 'Database connection is temporarily unavailable. Please retry in a moment.',
          hi: 'डेटाबेस कनेक्शन अस्थायी रूप से अनुपलब्ध है। कृपया कुछ क्षण बाद पुनः प्रयास करें।',
        },
      })
    );
  }
}
