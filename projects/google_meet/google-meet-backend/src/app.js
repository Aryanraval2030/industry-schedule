import path from 'path';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { corsOptions } from './config/corsOptions.js';
import { errorHandler, notFound } from './middleware/errorMiddleware.js';
import { sendSuccess } from './utils/apiResponse.js';

import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import meetingRoutes from './routes/meetingRoutes.js';
import participantRoutes from './routes/participantRoutes.js';
import fileRoutes from './routes/fileRoutes.js';
import recordingRoutes from './routes/recordingRoutes.js';
import permissionRoutes from './routes/permissionRoutes.js';

const app = express();

app.use(cors(corsOptions));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());

app.use('/uploads/profiles', express.static(path.resolve(process.cwd(), 'uploads', 'profiles')));

app.get('/api/health', (req, res) => {
  sendSuccess(res, 200, 'Server is healthy', {
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString()
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/meetings', meetingRoutes);
app.use('/api/participants', participantRoutes);
app.use('/api/files', fileRoutes);
app.use('/api/recordings', recordingRoutes);
app.use('/api/permissions', permissionRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
