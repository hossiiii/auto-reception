/** @type {import('next').NextConfig} */
const nextConfig = {
  // Disable React StrictMode to prevent double WebRTC connections in development
  reactStrictMode: false,
  
  // Enable server-side logging
  experimental: {
    serverComponentsExternalPackages: ['googleapis'],
  },
  
  // Logging configuration
  logging: {
    fetches: {
      fullUrl: true,
    },
  },
  
  // HTTPS configuration for WebRTC support
  async headers() {
    return [
      {
        source: '/api/:path*',
        headers: [
          { key: 'Access-Control-Allow-Origin', value: '*' },
          { key: 'Access-Control-Allow-Methods', value: 'GET, POST, PUT, DELETE, OPTIONS' },
          { key: 'Access-Control-Allow-Headers', value: 'Content-Type, Authorization' },
        ],
      },
    ]
  },
}

module.exports = nextConfig