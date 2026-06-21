import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import { connectDB, getDbStatus } from './db.js';
import authRoutes from './routes/authRoutes.js';
import promptRoutes from './routes/promptRoutes.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map(origin => origin.trim())
  : '*';

// Enable CORS
app.use(cors({
  origin: allowedOrigins,
  credentials: true
}));

app.use(express.json());

// Global Rate Limiting
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Limit each IP to 100 requests per window
  message: { success: false, message: 'Too many requests. Please try again later.' }
});
app.use(globalLimiter);

// System Status Endpoint
app.get('/api/status', (req, res) => {
  res.json({
    success: true,
    status: 'online',
    database: getDbStatus(),
    gemini: process.env.GEMINI_API_KEY ? 'Configured' : 'Demo/Mock Mode',
    googleAuth: process.env.GOOGLE_CLIENT_ID ? 'Configured' : 'Demo/Mock Mode',
    timestamp: new Date()
  });
});

// Bind route handlers
app.use('/api/auth', authRoutes);
app.use('/api/prompts', promptRoutes);

// Root route
app.get('/', (req, res) => {
  res.send('PromptEasy API Server is running.');
});

// Startup Database connection
connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`========================================`);
    console.log(`PromptEasy Backend Server running on Port ${PORT}`);
    console.log(`Database Mode: ${getDbStatus()}`);
    console.log(`AI Engine: ${process.env.GEMINI_API_KEY ? 'Gemini 2.5 API' : 'Rule-Based Heuristics'}`);
    console.log(`========================================`);
  });
}).catch(err => {
  console.error('Failed to initialize database connection:', err);
  process.exit(1);
});
