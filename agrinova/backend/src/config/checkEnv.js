// `npm run check:env` — .env padhta hai aur batata hai theek hai ya nahi.
// Server shuru nahi karta, is liye masla dhoondna aasaan hai.

import { env } from './env.js';

console.log('Environment looks good.');
console.log(`  NODE_ENV      : ${env.NODE_ENV}`);
console.log(`  PORT          : ${env.PORT}`);
console.log(`  CORS_ORIGIN   : ${env.CORS_ORIGIN}`);
console.log(`  Database host : ${new URL(env.databaseUrl.replace(/^mysql:\/\//, 'http://')).host}`);
console.log('  Secrets       : present and long enough');
