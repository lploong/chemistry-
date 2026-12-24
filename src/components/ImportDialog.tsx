'use client';

import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { MoleculeDef } from '@/lib/molecules';
import { IMPORT_SAMPLE, parseMoleculeJson } from '@/lib/importMol';

interface Props {
  open: boolean;
  onClose: () => void;
  onImport: (molecule: MoleculeDef) => void;
}

const SCHEMA_HINT = `{
  "name": "分子名称", "formula": "化学式",
  "category": "element | compound",
  "atoms": [{ "el": "C", "pos": [x, y, z], "charge": "δ+" }],
  "bonds": [{ "a": 0, "b": 1, "pi": 1, "piNormals": [[0,0,1]] }],
  "delocalized": [{ "atoms": [0,1,2], "kind": "ring | chain",
                    "electrons": 6, "label": "Π₆⁶ 大 π 键" }]
}`;

export default function ImportDialog({ open, onClose, onImport }: Props) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setError('');
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleImport = () => {
    if (!text.trim()) {
      setError('请先粘贴分子 JSON，或点击「载入示例」。');
      return;
    }
    const result = parseMoleculeJson(text);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onImport(result.molecule);
    setText('');
    setError('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="fade-in flex max-h-[86vh] w-full max-w-[600px] flex-col border border-line bg-ink-2">
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <div>
            <h2 className="font-display text-[14px] font-bold tracking-wide text-fg">导入分子素材</h2>
            <p className="mt-0.5 font-code text-[10px] tracking-wider text-dim">
              IMPORT MOLECULE JSON
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="关闭"
            className="flex h-7 w-7 items-center justify-center border border-line text-dim transition-colors hover:border-sigma/50 hover:text-sigma"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="thin-scroll flex-1 overflow-y-auto px-5 py-4">
          <p className="text-[12px] leading-[1.8] text-fg/75">
            粘贴一段 JSON 描述即可把任意分子加入素材库：给出原子坐标与化学键，
            <span className="text-sigma">pi</span> 表示定域 π 键数量（0/1/2），
            <span className="text-pideloc">delocalized</span> 描述离域 π 体系。
          </p>

          <pre className="thin-scroll mt-3 overflow-x-auto border border-line bg-ink px-3 py-2.5 font-code text-[10px] leading-[1.7] text-dim">
            {SCHEMA_HINT}
          </pre>

          <div className="mt-3 flex items-center justify-between">
            <span className="font-code text-[10px] text-dim">JSON</span>
            <button
              onClick={() => {
                setText(IMPORT_SAMPLE);
                setError('');
              }}
              className="border border-line px-2 py-1 font-body text-[11px] text-dim transition-colors hover:border-sigma/50 hover:text-sigma"
            >
              载入示例（甲醛）
            </button>
          </div>

          <textarea
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setError('');
            }}
            spellCheck={false}
            placeholder="在此粘贴分子素材 JSON…"
            className="thin-scroll mt-2 h-[220px] w-full resize-none border border-line bg-ink px-3 py-2.5 font-code text-[11px] leading-[1.7] text-fg outline-none placeholder:text-dim/60 focus:border-sigma/50"
          />

          {error && (
            <p className="mt-2 border border-[#E2574C]/40 bg-[#E2574C]/10 px-3 py-2 text-[11px] leading-5 text-[#F08A82]">
              {error}
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-line px-5 py-3">
          <button
            onClick={onClose}
            className="border border-line px-3.5 py-1.5 font-body text-[12px] text-dim transition-colors hover:text-fg"
          >
            取消
          </button>
          <button
            onClick={handleImport}
            className="border border-sigma/50 bg-sigma/10 px-3.5 py-1.5 font-body text-[12px] text-sigma transition-colors hover:bg-sigma/20"
          >
            导入并展示
          </button>
        </div>
      </div>
    </div>
  );
}
