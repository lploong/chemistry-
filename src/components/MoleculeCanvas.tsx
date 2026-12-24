'use client';

import { useEffect, useRef } from 'react';
import type { MoleculeDef } from '@/lib/molecules';
import { MoleculeScene, type FocusType, type SceneOptions } from '@/lib/scene';

export type ViewPreset = 'front' | 'top' | 'side';

interface Props {
  molecule: MoleculeDef;
  progress: number;
  showLabels: boolean;
  showCloud: boolean;
  focus: FocusType;
  autoRotate: boolean;
  viewRequest: { preset: ViewPreset; nonce: number } | null;
}

export default function MoleculeCanvas({
  molecule,
  progress,
  showLabels,
  showCloud,
  focus,
  autoRotate,
  viewRequest,
}: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<MoleculeScene | null>(null);

  // 初始化渲染器（只执行一次）
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const scene = new MoleculeScene(host);
    sceneRef.current = scene;
    return () => {
      scene.dispose();
      sceneRef.current = null;
    };
  }, []);

  // 切换分子
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    scene.setMolecule(molecule);
  }, [molecule]);

  // 显示选项
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    const options: SceneOptions = { showLabels, showCloud, focus, autoRotate };
    scene.setOptions(options);
  }, [showLabels, showCloud, focus, autoRotate]);

  // 成键进度
  useEffect(() => {
    sceneRef.current?.setProgress(progress);
  }, [progress]);

  // 视角切换
  useEffect(() => {
    if (!viewRequest) return;
    sceneRef.current?.setView(viewRequest.preset);
  }, [viewRequest]);

  return <div ref={hostRef} className="absolute inset-0" />;
}
