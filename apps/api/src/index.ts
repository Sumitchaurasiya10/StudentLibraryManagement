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
import { requestMetricsStorage, RequestMetrics } from './config/database';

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
          originHost.endsWith('studynest.app') ||
          originHost.endsWith('studynest.com') ||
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

// API Performance Monitoring Middleware
app.use((req: express.Request, res: express.Response, next: express.NextFunction) => {
  const reqStart = Date.now();
  const metrics: RequestMetrics = { queryCount: 0, dbDuration: 0, connectDuration: 0 };

  requestMetricsStorage.run(metrics, () => {
    res.on('finish', () => {
      const totalDuration = Date.now() - reqStart;
      const dbDuration = metrics.dbDuration;
      const connectDuration = metrics.connectDuration;
      const queryCount = metrics.queryCount;

      // Log development & production performance metrics
      if (req.path.startsWith('/api') && req.path !== '/api/v1/health') {
        const status = res.statusCode;
        const color = status >= 500 ? '\x1b[31m' : status >= 400 ? '\x1b[33m' : '\x1b[32m';
        const reset = '\x1b[0m';
        let logLine = `[API Perf] ${req.method} ${req.originalUrl || req.url} ${color}${status}${reset} - Total: ${totalDuration}ms (SQL: ${dbDuration}ms, Connect: ${connectDuration}ms in ${queryCount} queries)`;
        if (totalDuration > 1000) {
          logLine += ` \x1b[33m[SLOW REQUEST WARNING]\x1b[0m`;
        }
        console.log(logLine);
      }
    });
    next();
  });
});

// Request logger middleware
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

let isDbReady = false;

// Middleware to ensure DB is initialized before processing API routes
app.use((req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (isDbReady || !req.path.startsWith('/api')) {
    return next();
  }
  
  // Wait up to 25 seconds for DB initialization to complete
  const startTime = Date.now();
  const pollInterval = setInterval(() => {
    if (isDbReady) {
      clearInterval(pollInterval);
      return next();
    }
    if (Date.now() - startTime > 25000) {
      clearInterval(pollInterval);
      return res.status(503).json({
        success: false,
        message: 'Database initialization in progress. Please retry momentarily.',
      });
    }
  }, 100);
});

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
    // Start listening immediately so port 5000 is open and no connection-refused errors occur
    server.listen(PORT, () => {
      console.log(`[API Server] Running with Socket.io at http://localhost:${PORT}`);
      console.log(`[API Server] Environment: ${process.env.NODE_ENV || 'development'}`);
    });

    // Only run migration seeding on start if env demands it or in development mode
    if (process.env.INIT_DB !== 'false') {
      await initializeDatabase();
    }
    isDbReady = true;

    startAttendanceCron();
    startNotificationScheduler();
  } catch (err) {
    console.error('Fatal Server Boot Error:', err);
    process.exit(1);
  }
};

startServer();

export default app;
