/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  reactStrictMode: true,
  experimental: {
    serverActions: {
      allowedOrigins: [
        "localhost",
        "localhost:3000",
        "5.78.108.196",
        "5.78.108.196:3000",
        "5.78.108.196:80",
      ],
    },
  },
};

export default nextConfig;
