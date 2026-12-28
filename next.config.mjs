/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Allow the Arena live-preview proxy host during `next dev`.
  allowedDevOrigins: ["*.e2b.app", "localhost", "127.0.0.1"],
  experimental: { optimizePackageImports: ["lucide-react"] },
};
export default nextConfig;
