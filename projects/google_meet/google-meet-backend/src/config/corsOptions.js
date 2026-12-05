const parseAllowedOrigins = () => {
  const rawOrigins = process.env.CLIENT_URL || 'http://localhost:5173';
  return rawOrigins
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
};

export const corsOptions = {
  origin: (origin, callback) => {
    const allowedOrigins = parseAllowedOrigins();
    if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
};
