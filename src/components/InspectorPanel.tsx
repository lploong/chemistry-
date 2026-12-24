'use client';

import { Check, Copy } from 'lucide-react';
import type { MoleculeDef } from '@/lib/molecules';
import type { FocusType } from '@/lib/scene';
import { cn } from '@/lib/utils';
import EnergyCurve from './EnergyCurve';

interface Props {
  molecule: MoleculeDef;
  focus: FocusType;
  onFocusChange: (focus: FocusType) => void;
  progress: number;
  onExport: () => void;
  exported: boolean;
}

function SectionTitle({ index, title }: { index: string; title: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="font-code text-[10px] text-sigma/70">{index}</span>
      <h3 className="font-display text-[12px] font-bold tracking-wide text-fg/90">{title}</h3>
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}

export default function InspectorPanel({
  molecule,
  focus,
  onFocusChange,
  progress,
  onExport,
  exported,
}: Props) {
  const sigmaCount = molecule.bonds.length;
  const piCount = molecule.bonds.reduce((sum, b) => sum + (b.pi ?? 0), 0);
  const delocCount = molecule.delocalized?.length ?? 0;

  const legend: Array<{
    key: FocusType;
    label: string;
    sub: string;
    color: string;
    count: number;
  }> = [
    {
      key: 'sigma',
      label: 'σ 共价键',
      sub: '头碰头重叠，电子云沿键轴集中',
      color: '#F2B34B',
      count: sigmaCount,
    },
    {
      key: 'pi-local',
      label: '定域 π 键',
      sub: '肩并肩重叠，电子云分居键轴两侧',
      color: '#E2618F',
      count: piCount,
    },
    {
      key: 'pi-delocalized',
      label: '离域 π 键',
      sub: '多个 p 轨道连续重叠，电子离域',
      color: '#8E7BFF',
      count: delocCount,
    },
  ];

  const rows: Array<{ label: string; value: string }> = [
    { label: '键长', value: molecule.bondLength || '—' },
    { label: '键角', value: molecule.bondAngle || '—' },
    { label: '键的极性', value: molecule.polarity === 'polar' ? '极性共价键' : '非极性共价键' },
    { label: '轨道重叠', value: molecule.orbital || '—' },
  ];

  return (
    <div className="flex flex-col gap-6 px-4 py-4 lg:py-5">
      <div>
        <div className="flex items-baseline gap-2">
          <h2 className="font-display text-[19px] font-bold leading-none tracking-wide text-fg">
            {molecule.name}
          </h2>
          <span className="font-code text-[13px] text-sigma">{molecule.formula}</span>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="border border-line px-1.5 py-0.5 text-[10px] text-dim">
            {molecule.kindLabel}
          </span>
          <span
            className={cn(
              'border px-1.5 py-0.5 text-[10px]',
              molecule.category === 'element'
                ? 'border-energy/40 text-energy'
                : 'border-pilocal/40 text-pilocal',
            )}
          >
            {molecule.category === 'element' ? '单质' : '化合物'}
          </span>
          {molecule.custom && (
            <span className="border border-energy/40 px-1.5 py-0.5 text-[10px] text-energy">
              自定义导入
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <SectionTitle index="01" title="键型图例" />
        <div className="flex flex-col gap-1">
          {legend.map((item) => {
            const disabled = item.count === 0;
            const active = focus === item.key;
            return (
              <button
                key={item.key}
                disabled={disabled}
                onClick={() => onFocusChange(active ? 'all' : item.key)}
                className={cn(
                  'flex items-center gap-2.5 border px-2.5 py-2 text-left transition-colors duration-200',
                  disabled
                    ? 'cursor-not-allowed border-transparent opacity-35'
                    : active
                      ? 'border-transparent bg-white/[0.05]'
                      : 'border-transparent hover:bg-white/[0.03]',
                )}
                style={active ? { borderColor: `${item.color}66` } : undefined}
              >
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ background: item.color, boxShadow: `0 0 8px ${item.color}99` }}
                />
                <span className="min-w-0 flex-1">
                  <span
                    className="block text-[12px] leading-4"
                    style={{ color: active ? item.color : '#D8E2E4' }}
                  >
                    {item.label}
                  </span>
                  <span className="block text-[10px] leading-4 text-dim">{item.sub}</span>
                </span>
                <span className="font-code text-[11px] text-dim">×{item.count}</span>
              </button>
            );
          })}
        </div>
        {focus !== 'all' && (
          <button
            onClick={() => onFocusChange('all')}
            className="self-start font-code text-[10px] text-dim underline decoration-dotted underline-offset-4 transition-colors hover:text-sigma"
          >
            显示全部化学键
          </button>
        )}
      </div>

      <div className="flex flex-col gap-3">
        <SectionTitle index="02" title="结构数据" />
        <dl className="grid grid-cols-[64px_1fr] gap-x-3 gap-y-2">
          {rows.map((row) => (
            <div key={row.label} className="contents">
              <dt className="text-[11px] leading-5 text-dim">{row.label}</dt>
              <dd className="font-code text-[11px] leading-5 text-fg/90">{row.value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="flex flex-col gap-3">
        <SectionTitle index="03" title="成键原理" />
        <p className="text-[12px] leading-[1.85] text-fg/75">{molecule.summary}</p>
        {molecule.notes.length > 0 && (
          <ul className="flex flex-col gap-1.5">
            {molecule.notes.map((note) => (
              <li key={note} className="flex gap-2 text-[11px] leading-[1.7] text-dim">
                <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-sigma/70" />
                <span>{note}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex flex-col gap-3">
        <SectionTitle index="04" title="体系能量曲线" />
        <EnergyCurve progress={progress} />
        <p className="text-[10px] leading-[1.7] text-dim/80">
          原子靠近时体系能量下降，到达平衡核间距 r₀ 时能量最低，键最稳定；再靠近则核间斥力急剧上升。
        </p>
      </div>

      <button
        onClick={onExport}
        className="flex items-center justify-center gap-1.5 border border-line bg-ink px-3 py-2 font-body text-[11px] text-dim transition-colors duration-200 hover:border-sigma/50 hover:text-sigma"
      >
        {exported ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
        {exported ? '已复制到剪贴板' : '复制该分子素材 JSON'}
      </button>
    </div>
  );
}
