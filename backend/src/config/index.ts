import dotenv from 'dotenv';
dotenv.config();

export const config = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '4000', 10),
  apiPrefix: process.env.API_PREFIX || '/api/v1',
  appName: process.env.APP_NAME || 'EnterpriseX ERP',
  
  jwt: {
    secret: process.env.JWT_SECRET || 'super_secret_jwt_hmac_sha256_key_for_dev_min_32_chars_long',
    expiresIn: process.env.JWT_EXPIRES_IN || '1h',
    refreshSecret: process.env.JWT_REFRESH_SECRET || 'super_secret_jwt_refresh_token_key_dev_minimum_32_chars',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d'
  },
  
  database: {
    url: process.env.DATABASE_URL || 'postgresql://enterprisex_admin:change_me_in_prod@localhost:5432/enterprisex_db',
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    user: process.env.DB_USER || 'enterprisex_admin',
    password: process.env.DB_PASSWORD || 'change_me_in_prod',
    name: process.env.DB_NAME || 'enterprisex_db',
    poolMin: parseInt(process.env.DB_POOL_MIN || '2', 10),
    poolMax: parseInt(process.env.DB_POOL_MAX || '20', 10),
    timeoutMs: parseInt(process.env.DB_TIMEOUT_MS || '5000', 10)
  },

  pythonService: {
    url: process.env.PYTHON_SERVICE_URL || 'http://localhost:8000',
    apiKey: process.env.PYTHON_SERVICE_API_KEY || 'enterprisex_internal_service_key_dev_2026'
  },

  integrations: {
    mockEmail: process.env.MOCK_EMAIL_ENABLED !== 'false',
    storagePath: process.env.MOCK_STORAGE_PATH || './uploads',
    vendorApiUrl: process.env.MOCK_VENDOR_API_URL || 'https://mock-vendor.enterprisex.local/api/v1',
    timeoutMs: parseInt(process.env.INTEGRATION_TIMEOUT_MS || '8000', 10),
    retryCount: parseInt(process.env.INTEGRATION_RETRY_COUNT || '3', 10)
  }
};
