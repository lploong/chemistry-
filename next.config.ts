import type { NextConfig } from 'next';

/**
 * GitHub Pages 静态导出开关。
 * 只在 CI（GitHub Actions）里设置 GITHUB_PAGES=1 时生效，
 * 本地开发 / 沙箱预览仍然走标准的 Next.js 服务端模式。
 */
const isPages = process.env.GITHUB_PAGES === '1';
const basePath = isPages ? (process.env.GITHUB_PAGES_BASE_PATH ?? '/chemistry-') : '';

const nextConfig: NextConfig = {
  serverExternalPackages: ['coze-coding-dev-sdk'],
  allowedDevOrigins: ['*.dev.coze.site'],
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*',
        pathname: '/**',
      },
    ],
    ...(isPages ? { unoptimized: true } : {}),
  },
  ...(isPages
    ? {
        output: 'export' as const,
        basePath,
        trailingSlash: true,
      }
    : {}),
};

export default nextConfig;
