/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  output: 'standalone',
  async rewrites() {
    return [
      {
        source: '/api/v1/:path*',
        destination: 'http://localhost:4000/api/v1/:path*',
      },
      {
        source: '/api/analytics/:path*',
        destination: 'http://localhost:8000/api/v1/analytics/:path*',
      },
    ];
  },
};

module.exports = nextConfig;
