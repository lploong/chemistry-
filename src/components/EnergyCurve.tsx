'use client';

import { useMemo } from 'react';
import { distanceFactor } from '@/lib/formation';

interface Props {
  progress: number;
}

const W = 300;
const H = 128;
const PAD_L = 30;
const PAD_R = 14;
const PAD_T = 16;
const PAD_B = 26;

const RE = 1;
const A = 2.2;
const R_MIN = 0.62;
const R_MAX = 3.2;
const E_MIN = -1.08;
const E_MAX = 0.78;

const morse = (r: number) => {
  const t = 1 - Math.exp(-A * (r - RE));
  return t * t - 1;
};

const xOf = (r: number) => PAD_L + ((r - R_MIN) / (R_MAX - R_MIN)) * (W - PAD_L - PAD_R);
const yOf = (e: number) => H - PAD_B - ((e - E_MIN) / (E_MAX - E_MIN)) * (H - PAD_T - PAD_B);

export default function EnergyCurve({ progress }: Props) {
  const path = useMemo(() => {
    const pts: string[] = [];
    const steps = 90;
    for (let i = 0; i <= steps; i += 1) {
      const r = R_MIN + ((R_MAX - R_MIN) * i) / steps;
      const x = xOf(r);
      const y = yOf(morse(r));
      pts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(2)},${y.toFixed(2)}`);
    }
    return pts.join(' ');
  }, []);

  const factor = distanceFactor(progress);
  const markerR = Math.min(R_MAX, Math.max(R_MIN, factor));
  const markerX = xOf(markerR);
  const markerY = yOf(morse(markerR));
  const minX = xOf(RE);
  const minY = yOf(-1);

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="体系能量随核间距变化曲线">
        {/* 坐标轴 */}
        <line x1={PAD_L} y1={H - PAD_B} x2={W - PAD_R} y2={H - PAD_B} stroke="#1E2C31" strokeWidth="1" />
        <line x1={PAD_L} y1={PAD_T - 4} x2={PAD_L} y2={H - PAD_B} stroke="#1E2C31" strokeWidth="1" />

        {/* 平衡位置 */}
        <line
          x1={minX}
          y1={minY}
          x2={minX}
          y2={H - PAD_B}
          stroke="#2A3B41"
          strokeWidth="1"
          strokeDasharray="3 3"
        />
        <line
          x1={minX}
          y1={minY}
          x2={W - PAD_R}
          y2={minY}
          stroke="#2A3B41"
          strokeWidth="1"
          strokeDasharray="3 3"
        />

        {/* 能量曲线 */}
        <path d={path} fill="none" stroke="#5FD3C0" strokeWidth="1.6" strokeLinecap="round" />

        {/* 当前核间距标记 */}
        <line
          x1={markerX}
          y1={markerY}
          x2={markerX}
          y2={H - PAD_B}
          stroke="#F2B34B"
          strokeWidth="1"
          strokeDasharray="2 3"
          opacity="0.7"
        />
        <circle cx={markerX} cy={markerY} r="5" fill="#F2B34B" opacity="0.18" />
        <circle cx={markerX} cy={markerY} r="2.6" fill="#F2B34B" />

        {/* 标注 */}
        <text x={minX + 4} y={minY - 5} fill="#5FD3C0" fontSize="8" fontFamily="var(--font-code)">
          能量最低 · 成键
        </text>
        <text x={PAD_L - 4} y={PAD_T + 2} fill="#7C8E92" fontSize="8" textAnchor="end" fontFamily="var(--font-code)">
          E
        </text>
        <text x={W - PAD_R} y={H - PAD_B + 14} fill="#7C8E92" fontSize="8" textAnchor="end" fontFamily="var(--font-code)">
          核间距 r →
        </text>
        <text x={PAD_L} y={H - PAD_B + 14} fill="#7C8E92" fontSize="8" fontFamily="var(--font-code)">
          r = {factor.toFixed(2)} r₀
        </text>
      </svg>
    </div>
  );
}
