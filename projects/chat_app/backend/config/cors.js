const DEFAULT_LOCAL_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
];

const normalizeOrigin = (origin) => origin.trim().replace(/\/+$/, '');

/**
 * Build the set of allowed CORS origins from CLIENT_URL (comma-separated)
 * along with local Vite development origins.
 * @returns {Set<string>}
 */
export const getAllowedOrigins = () => {
  const configuredOrigins = (process.env.CLIENT_URL || '')
    .split(',')
    .map(normalizeOrigin)
    .filter(Boolean);

  return new Set([...DEFAULT_LOCAL_ORIGINS, ...configuredOrigins]);
};

/**
 * Shared CORS configuration for Express and Socket.IO.
 */
export const corsOptions = {
  origin: (origin, callback) => {
    // Allow requests without an Origin header (e.g., curl, health checks, server-to-server)
    if (!origin) {
      return callback(null, true);
    }

    const allowedOrigins = getAllowedOrigins();
    if (allowedOrigins.has(normalizeOrigin(origin))) {
      return callback(null, true);
    }

    return callback(null, false);
  },
  credentials: true,
};
