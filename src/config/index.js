import 'dotenv/config';

const config = {
  medify: {
    baseUrl: process.env.MEDIFY_BASE_URL || 'https://rs-mulia-pajajaran.medifyapp.com',
    email: process.env.MEDIFY_EMAIL || 'user@rsmulia.com',
    password: process.env.MEDIFY_PASSWORD || '654321',
  },
  bot: {
    sessionTimeoutMs: (parseInt(process.env.SESSION_TIMEOUT_MINUTES) || 30) * 60 * 1000,
    name: process.env.BOT_NAME || 'RS Mulia Bogor',
  },
};

export default config;
