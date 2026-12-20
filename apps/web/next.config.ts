import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // Trace from the monorepo root so the standalone build includes hoisted dependencies.
  outputFileTracingRoot: path.join(import.meta.dirname, "../.."),
  reactCompiler: true,
};

export default nextConfig;
