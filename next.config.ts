import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep the local development UI clean for SignAI demos/tests.
  // This hides the Next.js development indicator badge (the black "N").
  agentRules: process.env.SIGNAI_OFFLINE_PREVIEW === '1' ? false : undefined,
  devIndicators: false,
  experimental: {
    agentUpgrade: process.env.SIGNAI_OFFLINE_PREVIEW === '1' ? false : 'security',
  },
};

export default nextConfig;
