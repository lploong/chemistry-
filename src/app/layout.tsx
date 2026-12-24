import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: '分子成键演示台 · 三维化学键可视化',
    template: '%s | 分子成键演示台',
  },
  description:
    '可交互的三维分子模型工作台：演示共价键（σ 键）、定域 π 键、离域 π 键的形态与分布，并逐帧动画呈现化学键的形成过程。',
  keywords: ['化学键', '分子结构', '三维分子模型', '共价键', 'π 键', '成键动画', '化学教学'],
  authors: [{ name: 'Bond Atlas' }],
  robots: { index: true, follow: true },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body className="antialiased">{children}</body>
    </html>
  );
}
