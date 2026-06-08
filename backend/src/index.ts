import 'dotenv/config';
import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import router from './routes';
import { initDb } from './database/db';

const app = express();
const PORT = process.env.PORT || 5000;

// Security and request parsing middlewares
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:4200',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Wire app routes
app.use('/api', router);

// Error handling middleware
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('Express Error:', err);
  res.status(500).json({ error: 'Internal server error occurred.' });
});

// Start function
const startServer = async () => {
  try {
    // Only initialize DB if not in test environment
    if (process.env.NODE_ENV !== 'test') {
      await initDb();
    }
    app.listen(PORT, () => {
      console.log(`[WorkBharat Backend] Server running on port ${PORT}`);
    });
  } catch (err) {
    console.error('Fatal error starting backend server:', err);
    process.exit(1);
  }
};

if (process.env.NODE_ENV !== 'test') {
  startServer();
}

export default app;
