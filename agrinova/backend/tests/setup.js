// Tests ke liye environment. Asli .env par bharosa nahi karte, taake test kabhi
// development database ko na chhue.

process.env.NODE_ENV = 'test';
process.env.PORT = '4001';
process.env.DATABASE_URL = 'mysql://test:test@localhost:3306/agrinova_test';
process.env.TEST_DATABASE_URL = 'mysql://test:test@localhost:3306/agrinova_test';
process.env.JWT_ACCESS_SECRET = 'test_access_secret_that_is_long_enough_0123456789';
process.env.JWT_REFRESH_SECRET = 'test_refresh_secret_that_is_long_enough_0123456789';
process.env.CORS_ORIGIN = 'http://localhost:5173';
process.env.COOKIE_SECURE = 'false';
process.env.UPLOAD_DIR = 'uploads';
process.env.ML_SERVICE_URL = 'http://127.0.0.1:8000';
process.env.ML_TIMEOUT_MS = '5000';
process.env.LOG_LEVEL = 'error';
