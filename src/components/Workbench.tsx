'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Box, Cloud, Eye, Rotate3d } from 'lucide-react';
import FormationBar from './FormationBar';
import ImportDialog from './ImportDialog';
import InspectorPanel from './InspectorPanel';
import MoleculeCanvas, { type ViewPreset } from './MoleculeCanvas';
import MoleculeLibrary from './MoleculeLibrary';
import { buildStages } from '@/lib/formation';
import { MOLECULES, type MoleculeDef } from '@/lib/molecules';
import type { FocusType } from '@/lib/scene';
import { cn } from '@/lib/utils';

const STORAGE_KEY = 'bond-atlas:custom-molecules';
const DURATION_MS = 9000;

function isMoleculeLike(value: unknown): value is MoleculeDef {
  if (!value || typeof value !== 'object') return false;
  const m = value as Record<string, unknown>;
  return (
    typeof m.id === 'string' &&
    typeof m.name === 'string' &&
    typeof m.formula === 'string' &&
    Array.isArray(m.atoms) &&
    Array.isArray(m.bonds)
  );
}

interface ToggleProps {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}

function ToggleButton({ active, onClick, icon, label }: ToggleProps) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'flex items-center gap-1.5 border px-2.5 py-1.5 font-body text-[11px] transition-colors duration-200',
        active
          ? 'border-sigma/50 bg-sigma/10 text-sigma'
          : 'border-line text-dim hover:border-line-2 hover:text-fg',
      )}
    >
      {icon}
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}

const VIEW_PRESETS: Array<{ key: ViewPreset; label: string }> = [
  { key: 'front', label: '正视' },
  { key: 'top', label: '俯视' },
  { key: 'side', label: '侧视' },
];

export default function Workbench() {
  const [moleculeId, setMoleculeId] = useState('h2');
  const [customMolecules, setCustomMolecules] = useState<MoleculeDef[]>([]);
  const [progress, setProgress] = useState(1);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [focus, setFocus] = useState<FocusType>('all');
  const [showLabels, setShowLabels] = useState(true);
  const [showCloud, setShowCloud] = useState(true);
  const [autoRotate, setAutoRotate] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [exported, setExported] = useState(false);
  const [viewRequest, setViewRequest] = useState<{ preset: ViewPreset; nonce: number } | null>(null);

  const progressRef = useRef(1);

  const allMolecules = useMemo(() => [...MOLECULES, ...customMolecules], [customMolecules]);
  const molecule = useMemo(
    () => allMolecules.find((m) => m.id === moleculeId) ?? MOLECULES[0],
    [allMolecules, moleculeId],
  );
  const stages = useMemo(() => buildStages(molecule), [molecule]);

  const seek = useCallback((value: number) => {
    const next = value < 0 ? 0 : value > 1 ? 1 : value;
    progressRef.current = next;
    setProgress(next);
  }, []);

  // 读取本地保存的自定义分子
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) return;
      setCustomMolecules(parsed.filter(isMoleculeLike).map((m) => ({ ...m, custom: true })));
    } catch {
      /* 忽略损坏的本地数据 */
    }
  }, []);

  // 成键过程播放
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(now - last, 120);
      last = now;
      const next = progressRef.current + (dt / DURATION_MS) * speed;
      if (next >= 1) {
        seek(1);
        setPlaying(false);
        return;
      }
      seek(next);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, speed, seek]);

  const handleSelect = useCallback(
    (id: string) => {
      setMoleculeId(id);
      setPlaying(false);
      setFocus('all');
      seek(1);
    },
    [seek],
  );

  const handlePlay = useCallback(() => {
    if (progressRef.current >= 0.999) seek(0);
    setPlaying(true);
  }, [seek]);

  const handleReplay = useCallback(() => {
    seek(0);
    setPlaying(true);
  }, [seek]);

  const handleSeek = useCallback(
    (value: number) => {
      setPlaying(false);
      seek(value);
    },
    [seek],
  );

  const persistCustom = useCallback((list: MoleculeDef[]) => {
    setCustomMolecules(list);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch {
      /* 存储不可用时忽略 */
    }
  }, []);

  const handleImport = useCallback(
    (mol: MoleculeDef) => {
      persistCustom([...customMolecules, mol]);
      setMoleculeId(mol.id);
      setPlaying(false);
      setFocus('all');
      seek(1);
    },
    [customMolecules, persistCustom, seek],
  );

  const handleDeleteCustom = useCallback(
    (id: string) => {
      persistCustom(customMolecules.filter((m) => m.id !== id));
      if (moleculeId === id) {
        setMoleculeId(MOLECULES[0].id);
        seek(1);
      }
    },
    [customMolecules, moleculeId, persistCustom, seek],
  );

  const handleExport = useCallback(() => {
    const text = JSON.stringify({ ...molecule, custom: undefined }, null, 2);
    const done = () => {
      setExported(true);
      window.setTimeout(() => setExported(false), 1800);
    };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => setExported(false));
    }
  }, [molecule]);

  // 键盘快捷键：空格播放/暂停，左右方向键微调成键进度
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (importOpen) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (playing) setPlaying(false);
        else handlePlay();
      } else if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') {
        e.preventDefault();
        setPlaying(false);
        seek(progressRef.current + (e.code === 'ArrowRight' ? 0.02 : -0.02));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [playing, importOpen, handlePlay, seek]);

  return (
    <div className="flex min-h-dvh w-full flex-col bg-ink text-fg lg:h-dvh lg:overflow-hidden">
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-line bg-ink-2/70 px-4 lg:px-5">
        <div className="flex items-center gap-3">
          <div className="flex h-7 w-7 items-center justify-center border border-sigma/40 text-sigma">
            <Box className="h-3.5 w-3.5" />
          </div>
          <div className="leading-tight">
            <h1 className="font-display text-[15px] font-bold tracking-wide text-fg">
              分子成键演示台
            </h1>
            <p className="hidden font-code text-[9.5px] uppercase tracking-[0.18em] text-dim sm:block">
              Bond Atlas · 三维化学键可视化
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <ToggleButton
            active={showLabels}
            onClick={() => setShowLabels((v) => !v)}
            icon={<Eye className="h-3.5 w-3.5" />}
            label="原子标注"
          />
          <ToggleButton
            active={showCloud}
            onClick={() => setShowCloud((v) => !v)}
            icon={<Cloud className="h-3.5 w-3.5" />}
            label="电子云"
          />
          <ToggleButton
            active={autoRotate}
            onClick={() => setAutoRotate((v) => !v)}
            icon={<Rotate3d className="h-3.5 w-3.5" />}
            label="自动旋转"
          />
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <aside className="flex max-h-[34vh] w-full shrink-0 border-b border-line bg-panel/40 lg:max-h-none lg:w-[268px] lg:border-b-0 lg:border-r">
          <MoleculeLibrary
            molecules={allMolecules}
            activeId={molecule.id}
            onSelect={handleSelect}
            onImport={() => setImportOpen(true)}
            onDeleteCustom={handleDeleteCustom}
          />
        </aside>

        <section className="relative min-h-[56vh] flex-1 lg:min-h-0">
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 42%, #122024 0%, #0b1214 52%, #080b0c 100%)',
            }}
          />

          <MoleculeCanvas
            molecule={molecule}
            progress={progress}
            showLabels={showLabels}
            showCloud={showCloud}
            focus={focus}
            autoRotate={autoRotate}
            viewRequest={viewRequest}
          />

          <div className="pointer-events-none absolute left-4 top-4 lg:left-6 lg:top-5">
            <div className="flex items-baseline gap-2.5">
              <h2 className="font-display text-[22px] font-bold leading-none tracking-wide text-fg">
                {molecule.name}
              </h2>
              <span className="font-code text-[14px] text-sigma">{molecule.formula}</span>
            </div>
            <p className="mt-1.5 font-code text-[10px] tracking-wider text-dim/70">
              拖拽旋转 · 滚轮缩放 · 空格播放
            </p>
          </div>

          <div className="absolute right-4 top-4 flex items-center gap-1 lg:right-6 lg:top-5">
            {VIEW_PRESETS.map((v) => (
              <button
                key={v.key}
                onClick={() => setViewRequest({ preset: v.key, nonce: Date.now() })}
                className="border border-line bg-ink-2/70 px-2 py-1 font-body text-[11px] text-dim transition-colors duration-200 hover:border-sigma/50 hover:text-sigma"
              >
                {v.label}
              </button>
            ))}
          </div>

          <FormationBar
            stages={stages}
            progress={progress}
            playing={playing}
            speed={speed}
            onPlay={handlePlay}
            onPause={() => setPlaying(false)}
            onReplay={handleReplay}
            onSeek={handleSeek}
            onSpeedChange={setSpeed}
          />
        </section>

        <aside className="w-full shrink-0 border-t border-line bg-panel/40 lg:w-[336px] lg:border-t-0 lg:border-l">
          <div className="thin-scroll h-full overflow-y-auto">
            <InspectorPanel
              molecule={molecule}
              focus={focus}
              onFocusChange={setFocus}
              progress={progress}
              onExport={handleExport}
              exported={exported}
            />
          </div>
        </aside>
      </div>

      <ImportDialog open={importOpen} onClose={() => setImportOpen(false)} onImport={handleImport} />
    </div>
  );
}
