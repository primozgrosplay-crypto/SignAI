import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep the local development UI clean for SignAI demos/tests.
  // This hides the Next.js development indicator badge (the black "N").
  devIndicators: false,
  experimental: {
    agentUpgrade: 'security',
  },
};

export default nextConfig;
