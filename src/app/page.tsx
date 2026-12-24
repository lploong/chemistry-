import type { Metadata } from 'next';
import Workbench from '@/components/Workbench';

export const metadata: Metadata = {
  title: '分子成键演示台 · 三维化学键可视化',
  description:
    '可交互的三维分子模型工作台：演示共价键（σ 键）、定域 π 键、离域 π 键的形态与分布，并逐帧动画呈现化学键的形成过程。',
};

export default function Home() {
  return <Workbench />;
}
