import withPWA from "next-pwa";

const nextConfig = {
  output: "standalone",
  reactStrictMode: true,
  experimental: {
    serverActions: {
      allowedOrigins: [
        "localhost",
        "localhost:3000",
        "meucoachai.com",
        "www.meucoachai.com",
        "5.78.108.196",
      ],
    },
  },
};

const withPWAConfig = withPWA({
  dest: "public",
  register: true,
  skipWaiting: true,
  disable: process.env.NODE_ENV === "development",
  runtimeCaching: [
    {
      urlPattern: /\/_next\/static\/.*/i,
      handler: 'CacheFirst',
      options: {
        cacheName: 'nextjs-static',
        expiration: { maxEntries: 60, maxAgeSeconds: 86400 },
      },
    },
    {
      urlPattern: /\.(png|jpg|jpeg|gif|svg|ico|webp)$/i,
      handler: 'CacheFirst',
      options: {
        cacheName: 'image-cache',
        expiration: { maxEntries: 50, maxAgeSeconds: 86400 },
      },
    },
    {
      urlPattern: /^https:\/\/(www\.)?meucoachai\.com\/api\/(?!threads).*/i,
      handler: 'NetworkFirst',
      options: {
        cacheName: 'api-cache',
        expiration: { maxEntries: 100, maxAgeSeconds: 300 },
        networkTimeoutSeconds: 3,
      },
    },
  ],
});

export default withPWAConfig(nextConfig);
