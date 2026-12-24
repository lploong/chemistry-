'use client';

import { useMemo, useState } from 'react';
import { Plus, Search, Trash2 } from 'lucide-react';
import type { MoleculeDef } from '@/lib/molecules';
import { bondTypeTags } from '@/lib/molecules';
import { cn } from '@/lib/utils';

interface Props {
  molecules: MoleculeDef[];
  activeId: string;
  onSelect: (id: string) => void;
  onImport: () => void;
  onDeleteCustom: (id: string) => void;
}

const TAG_COLORS: Record<string, string> = {
  sigma: 'var(--color-sigma)',
  'pi-local': 'var(--color-pilocal)',
  'pi-delocalized': 'var(--color-pideloc)',
};

const TAG_LABELS: Record<string, string> = {
  sigma: 'σ',
  'pi-local': 'π',
  'pi-delocalized': 'Π',
};

type Filter = 'all' | 'element' | 'compound';

const FILTERS: Array<{ key: Filter; label: string }> = [
  { key: 'all', label: '全部' },
  { key: 'element', label: '单质' },
  { key: 'compound', label: '化合物' },
];

export default function MoleculeLibrary({
  molecules,
  activeId,
  onSelect,
  onImport,
  onDeleteCustom,
}: Props) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return molecules.filter((m) => {
      if (filter !== 'all' && m.category !== filter) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.formula.toLowerCase().includes(q) ||
        m.kindLabel.toLowerCase().includes(q)
      );
    });
  }, [molecules, query, filter]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 border-b border-line px-4 py-4">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-[13px] font-bold tracking-wide text-fg">分子素材库</h2>
          <span className="font-code text-[10px] text-dim">{molecules.length} 种</span>
        </div>

        <div className="mt-3 flex items-center gap-2 border border-line bg-ink px-2.5 py-1.5 focus-within:border-sigma/50">
          <Search className="h-3.5 w-3.5 shrink-0 text-dim" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索名称 / 化学式"
            className="w-full bg-transparent font-body text-[12px] text-fg outline-none placeholder:text-dim/70"
          />
        </div>

        <div className="mt-3 flex items-center gap-1">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={cn(
                'border px-2.5 py-1 font-body text-[11px] transition-colors duration-200',
                filter === f.key
                  ? 'border-sigma/50 bg-sigma/10 text-sigma'
                  : 'border-line text-dim hover:border-line-2 hover:text-fg',
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto p-2">
        {list.length === 0 ? (
          <p className="px-2 py-8 text-center text-[12px] text-dim">没有匹配的分子</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {list.map((m) => {
              const active = m.id === activeId;
              const tags = bondTypeTags(m);
              return (
                <li key={m.id} className="group relative">
                  <button
                    onClick={() => onSelect(m.id)}
                    className={cn(
                      'group w-full border px-3 py-2.5 text-left transition-colors duration-200',
                      active
                        ? 'border-sigma/40 bg-sigma/[0.07]'
                        : 'border-transparent hover:border-line hover:bg-white/[0.02]',
                    )}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span
                        className={cn(
                          'font-code text-[13px] tracking-wide',
                          active ? 'text-sigma' : 'text-fg',
                        )}
                      >
                        {m.formula}
                      </span>
                      <span className="text-[10px] text-dim">{m.kindLabel}</span>
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <span
                        className={cn(
                          'text-[12px] transition-colors',
                          active ? 'text-fg/90' : 'text-dim group-hover:text-fg/80',
                        )}
                      >
                        {m.name}
                      </span>
                      <span className="flex items-center gap-1">
                        {m.custom && (
                          <span className="border border-energy/40 px-1 font-code text-[9px] leading-4 text-energy">
                            自定义
                          </span>
                        )}
                        {tags.map((t) => (
                          <span
                            key={t}
                            title={
                              t === 'sigma'
                                ? '含 σ 键'
                                : t === 'pi-local'
                                  ? '含定域 π 键'
                                  : '含离域 π 键'
                            }
                            className="flex h-3.5 w-3.5 items-center justify-center border font-code text-[9px] leading-none"
                            style={{
                              color: TAG_COLORS[t],
                              borderColor: `${TAG_COLORS[t]}55`,
                            }}
                          >
                            {TAG_LABELS[t]}
                          </span>
                        ))}
                      </span>
                    </div>
                  </button>
                  {m.custom && (
                    <button
                      aria-label="删除自定义分子"
                      onClick={() => onDeleteCustom(m.id)}
                      className="absolute right-1 top-1/2 hidden -translate-y-1/2 border border-line bg-ink p-1 text-dim hover:border-pilocal/50 hover:text-pilocal group-hover:block"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="shrink-0 border-t border-line p-3">
        <button
          onClick={onImport}
          className="flex w-full items-center justify-center gap-1.5 border border-line bg-ink px-3 py-2 font-body text-[12px] text-fg/85 transition-colors duration-200 hover:border-sigma/50 hover:text-sigma"
        >
          <Plus className="h-3.5 w-3.5" />
          导入分子素材
        </button>
        <p className="mt-2 font-code text-[10px] leading-4 text-dim/70">
          支持粘贴 JSON 描述原子坐标与化学键
        </p>
      </div>
    </div>
  );
}
