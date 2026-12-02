import path from "node:path";
import type { NextConfig } from "next";
import { redirecionamentos } from "./src/lib/rotas";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Um build de conferência pode ir para outra pasta (NEXT_DIST_DIR) sem
  // atropelar o `.next` de um servidor de desenvolvimento aberto.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Monorepo: a raiz do rastreamento de arquivos é a pasta do pnpm-workspace.
  outputFileTracingRoot: path.join(__dirname, "../.."),
  // Fase 2: os endereços das 13 abas antigas levam às 5 áreas novas.
  async redirects() {
    return redirecionamentos();
  },
};

export default nextConfig;
