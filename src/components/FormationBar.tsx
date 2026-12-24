'use client';

import { Pause, Play, RotateCcw } from 'lucide-react';
import type { FormationStage } from '@/lib/formation';
import { stageAt } from '@/lib/formation';
import { cn } from '@/lib/utils';

interface Props {
  stages: FormationStage[];
  progress: number;
  playing: boolean;
  speed: number;
  onPlay: () => void;
  onPause: () => void;
  onReplay: () => void;
  onSeek: (p: number) => void;
  onSpeedChange: (s: number) => void;
}

const SPEEDS = [0.5, 1, 2];
const pad = (n: number) => String(n).padStart(2, '0');

export default function FormationBar({
  stages,
  progress,
  playing,
  speed,
  onPlay,
  onPause,
  onReplay,
  onSeek,
  onSpeedChange,
}: Props) {
  const current = stageAt(stages, progress);

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 p-3 lg:p-5">
      <div className="pointer-events-auto border border-line bg-ink-2/92 px-4 py-3">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-code text-[10px] tracking-wider text-sigma/70">
                STEP {pad(current.index + 1)}/{pad(stages.length)}
              </span>
              <span className="font-display text-[13px] font-bold tracking-wide text-fg">
                {current.title}
              </span>
            </div>
            <p className="mt-1 text-[11.5px] leading-[1.75] text-dim">{current.detail}</p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {SPEEDS.map((s) => (
              <button
                key={s}
                onClick={() => onSpeedChange(s)}
                className={cn(
                  'border px-1.5 py-0.5 font-code text-[10px] transition-colors duration-200',
                  speed === s
                    ? 'border-sigma/50 text-sigma'
                    : 'border-line text-dim hover:text-fg',
                )}
              >
                {s}×
              </button>
            ))}
          </div>
        </div>

        <div className="mt-3 flex items-center gap-3">
          <button
            onClick={playing ? onPause : onPlay}
            aria-label={playing ? '暂停演示' : '播放成键过程'}
            className="flex h-8 w-8 shrink-0 items-center justify-center border border-sigma/50 text-sigma transition-colors duration-200 hover:bg-sigma/10"
          >
            {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          </button>
          <button
            onClick={onReplay}
            aria-label="从头重播"
            className="flex h-8 w-8 shrink-0 items-center justify-center border border-line text-dim transition-colors duration-200 hover:border-sigma/50 hover:text-sigma"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>

          <div className="flex flex-1 items-center gap-1">
            {stages.map((stage) => {
              const ratio = Math.min(1, Math.max(0, (progress - stage.from) / (stage.to - stage.from)));
              const isCurrent = stage.index === current.index;
              return (
                <button
                  key={stage.key}
                  title={stage.title}
                  aria-label={`跳转到 ${stage.title}`}
                  onClick={() => onSeek(stage.from + 0.002)}
                  className="group relative h-5 min-w-0"
                  style={{ flexGrow: Math.max(1, (stage.to - stage.from) * 10), flexBasis: 0 }}
                >
                  <span className="absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 bg-line" />
                  <span
                    className="absolute left-0 top-1/2 h-[2px] -translate-y-1/2 bg-sigma"
                    style={{ width: `${ratio * 100}%` }}
                  />
                  <span
                    className={cn(
                      'absolute -top-[1px] left-0 font-code text-[9px] transition-colors',
                      isCurrent ? 'text-sigma' : 'text-dim/50 group-hover:text-dim',
                    )}
                  >
                    {pad(stage.index + 1)}
                  </span>
                </button>
              );
            })}
          </div>

          <span className="w-9 shrink-0 text-right font-code text-[11px] text-dim">
            {Math.round(progress * 100)}%
          </span>
        </div>
      </div>
    </div>
  );
}
