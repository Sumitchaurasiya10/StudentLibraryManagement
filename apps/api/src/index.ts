import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import dotenv from 'dotenv';
import { createServer } from 'http';
import apiRouter from './routes';
import { initializeDatabase } from './config/init-db';
import { initializeSocket } from './services/socket.service';
import { startAttendanceCron } from './services/attendance.cron';
import { startNotificationScheduler } from './services/notification-scheduler.service';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const server = createServer(app);

// Initialize socket server
initializeSocket(server);

// Security Middlewares
app.use(helmet());
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow relative scripts/requests or local matching
      if (!origin) return callback(null, true);
      try {
        const originHost = new URL(origin).hostname;
        if (
          originHost === 'localhost' ||
          originHost === '127.0.0.1' ||
          originHost.endsWith('librarysaas.com')
        ) {
          return callback(null, true);
        }
        return callback(new Error(`Blocked by CORS policy: invalid origin ${origin}`));
      } catch (err) {
        return callback(new Error('Invalid Origin URL'));
      }
    },
    credentials: true,
  })
);

// Payload parser middlewares
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Request logger middleware
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// Main API Router mapping
app.use('/api/v1', apiRouter);

// Global Error Handler
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Unhandled Error:', err);
  const status = err.status || 500;
  const message = err.message || 'Internal Server Error';
  
  res.status(status).json({
    success: false,
    message,
    stack: process.env.NODE_ENV === 'production' ? undefined : err.stack,
  });
});

const startServer = async () => {
  try {
    // Only run migration seeding on start if env demands it or in development mode
    if (process.env.INIT_DB !== 'false') {
      await initializeDatabase();
    }
    server.listen(PORT, () => {
      console.log(`[API Server] Running with Socket.io at http://localhost:${PORT}`);
      console.log(`[API Server] Environment: ${process.env.NODE_ENV || 'development'}`);
      startAttendanceCron();
      startNotificationScheduler();
    });
  } catch (err) {
    console.error('Fatal Server Boot Error:', err);
    process.exit(1);
  }
};

startServer();

export default app;
