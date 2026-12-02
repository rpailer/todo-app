/** @type {import('next').NextConfig} */
const path = require('path')
const nextConfig = {
  reactStrictMode: true,
  output: 'standalone',
  basePath: process.env.BASE_PATH,
  //assetPrefix: process.env.BASE_PATH,
  turbopack: {
    root: path.join(__dirname, '.'),
  },
  env: {
    BASE_PATH: process.env.BASE_PATH, // pulls from .env file
    // CLOUDANT_* must NOT be listed here: `env` inlines values at build time,
    // which would override the ConfigMap/Secret values provided at runtime.
  },
  rewrites: async () => {
    return [
      {
        source: '/health',
        destination: '/api/health',
      },
    ];
  }
}

module.exports = nextConfig
