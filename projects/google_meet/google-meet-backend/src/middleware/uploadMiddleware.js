import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import { AppError } from '../utils/apiResponse.js';

const UPLOADS_ROOT = path.resolve(process.cwd(), 'uploads');

const ensureDirExists = (dirPath) => {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
};

export const resolveSafeUploadPath = (subDir, fileName) => {
  const safeBaseDir = path.resolve(UPLOADS_ROOT, subDir);
  const safeName = path.basename(String(fileName || ''));
  if (!safeName || safeName === '.' || safeName === '..') {
    throw new AppError('Invalid file path', 400);
  }

  const resolvedPath = path.resolve(safeBaseDir, safeName);
  if (!resolvedPath.startsWith(`${safeBaseDir}${path.sep}`)) {
    throw new AppError('Access to arbitrary file path is forbidden', 403);
  }

  return resolvedPath;
};

export const removeFileIfExists = (subDir, fileName) => {
  if (!fileName) return;
  try {
    const filePath = resolveSafeUploadPath(subDir, fileName);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch {
    // Ignore cleanup errors for missing files
  }
};

const createStorage = (subDir) =>
  multer.diskStorage({
    destination: (req, file, cb) => {
      const targetDir = path.resolve(UPLOADS_ROOT, subDir);
      ensureDirExists(targetDir);
      cb(null, targetDir);
    },
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase().replace(/[^a-z0-9.]/g, '');
      cb(null, `${uuidv4()}${ext}`);
    }
  });

const createFileFilter = (allowedMimeTypes, allowedExtensions, label) => (req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  const baseMime = file.mimetype.split(';')[0].trim().toLowerCase();

  if (allowedMimeTypes.includes(baseMime) || allowedExtensions.includes(ext)) {
    return cb(null, true);
  }

  return cb(new AppError(`Unsupported ${label} file type: ${file.mimetype}`, 400), false);
};

const PROFILE_MIMES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const PROFILE_EXTS = ['.jpg', '.jpeg', '.png', '.webp'];

const SHARED_FILE_MIMES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain',
  'text/csv',
  'application/zip',
  'application/x-zip-compressed',
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/gif',
  'image/webp',
  'audio/mpeg',
  'video/mp4',
  'video/webm'
];
const SHARED_FILE_EXTS = [
  '.pdf',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.ppt',
  '.pptx',
  '.txt',
  '.csv',
  '.zip',
  '.jpg',
  '.jpeg',
  '.png',
  '.gif',
  '.webp',
  '.mp3',
  '.mp4',
  '.webm'
];

const RECORDING_MIMES = [
  'video/webm',
  'video/mp4',
  'video/x-matroska',
  'audio/webm',
  'audio/ogg',
  'audio/wav',
  'audio/mpeg'
];
const RECORDING_EXTS = ['.webm', '.mp4', '.mkv', '.ogg', '.wav', '.mp3'];

const maxFileSizeBytes = (Number(process.env.MAX_FILE_SIZE_MB) || 25) * 1024 * 1024;
const maxRecordingSizeBytes = (Number(process.env.MAX_RECORDING_SIZE_MB) || 200) * 1024 * 1024;

export const uploadProfilePicture = multer({
  storage: createStorage('profiles'),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: createFileFilter(PROFILE_MIMES, PROFILE_EXTS, 'profile image')
});

export const uploadSharedFile = multer({
  storage: createStorage('files'),
  limits: { fileSize: maxFileSizeBytes },
  fileFilter: createFileFilter(SHARED_FILE_MIMES, SHARED_FILE_EXTS, 'shared')
});

export const uploadRecordingFile = multer({
  storage: createStorage('recordings'),
  limits: { fileSize: maxRecordingSizeBytes },
  fileFilter: createFileFilter(RECORDING_MIMES, RECORDING_EXTS, 'recording')
});
