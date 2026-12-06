import type { NextConfig } from "next";

const rawBasePath = process.env.NEXT_PUBLIC_BASE_PATH;
const basePath =
  rawBasePath === "/" || rawBasePath === ""
    ? ""
    : (rawBasePath ?? (process.env.VERCEL ? "" : "/aleng"));

const nextConfig: NextConfig = {
  basePath,
  transpilePackages: ["@aleng/content", "@aleng/core", "@aleng/db"],
  outputFileTracingIncludes: {
    "/**": [
      "../../packages/content/courses/en-for-sq/**/*",
      "../../packages/content/library/**/*",
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
