import type { MoleculeDef } from './molecules';

export type StageKey = 'approach' | 'overlap' | 'sigma' | 'pi' | 'deloc' | 'done';

export interface FormationStage {
  key: StageKey;
  index: number;
  title: string;
  detail: string;
  from: number;
  to: number;
}

export interface Timeline {
  sigmaFrom: number;
  sigmaTo: number;
  piFrom: number;
  piTo: number;
  hasPi: boolean;
  hasDeloc: boolean;
}

export function getTimeline(mol: MoleculeDef): Timeline {
  const hasPi = mol.bonds.some((b) => (b.pi ?? 0) > 0);
  const hasDeloc = (mol.delocalized?.length ?? 0) > 0;
  const extra = hasPi || hasDeloc;
  return {
    sigmaFrom: 0.48,
    sigmaTo: extra ? 0.7 : 0.92,
    piFrom: 0.7,
    piTo: 0.92,
    hasPi,
    hasDeloc,
  };
}

export function buildStages(mol: MoleculeDef): FormationStage[] {
  const tl = getTimeline(mol);
  const sigmaCount = mol.bonds.length;
  const piCount = mol.bonds.reduce((sum, b) => sum + (b.pi ?? 0), 0);
  const delocLabels = (mol.delocalized ?? []).map((d) => d.label).join('、');

  const list: Array<Omit<FormationStage, 'index'>> = [
    {
      key: 'approach',
      title: '原子相互靠近',
      detail: `各原子相距很远，电子云彼此独立、几乎不重叠，此时体系能量最高。`,
      from: 0,
      to: 0.3,
    },
    {
      key: 'overlap',
      title: '轨道开始重叠',
      detail: `原子继续靠近，${mol.orbital} 轨道开始接触，核间区域的电子云出现重叠。`,
      from: 0.3,
      to: 0.48,
    },
    {
      key: 'sigma',
      title: 'σ 键形成',
      detail: `电子云沿键轴方向"头碰头"重叠形成 σ 键：两核之间的电子密度升高，把原子核"粘"在一起，体系能量降到最低点。`,
      from: 0.48,
      to: tl.sigmaTo,
    },
  ];

  if (tl.hasPi) {
    list.push({
      key: 'pi',
      title: '定域 π 键形成',
      detail: `未参与杂化的 p 轨道彼此平行，从侧面"肩并肩"重叠形成定域 π 键；电子云分成键轴上下两瓣，呈镜面对称，重叠程度小于 σ 键。`,
      from: tl.piFrom,
      to: tl.piTo,
    });
  }

  if (tl.hasDeloc) {
    list.push({
      key: 'deloc',
      title: '离域 π 键形成',
      detail: `多个平行的 p 轨道首尾相接、连续重叠，π 电子不再属于某两个原子，而是在整个体系中离域，形成${delocLabels}。`,
      from: tl.piFrom,
      to: tl.piTo,
    });
  }

  list.push({
    key: 'done',
    title: '分子形成',
    detail: `${mol.name}（${mol.formula}）形成完毕：${sigmaCount} 个 σ 键${piCount > 0 ? ` + ${piCount} 个定域 π 键` : ''}${delocLabels ? ` + ${delocLabels}` : ''}把原子结合在一起。`,
    from: 0.92,
    to: 1,
  });

  return list.map((s, i) => ({ ...s, index: i }));
}

export function stageAt(stages: FormationStage[], p: number): FormationStage {
  for (const s of stages) {
    if (p < s.to) return s;
  }
  return stages[stages.length - 1];
}

/** 把进度映射为核间距相对值，用于能量曲线上的标记 */
export function distanceFactor(p: number): number {
  const k = Math.min(1, p / 0.48);
  return 1 + 1.6 * Math.pow(1 - k, 1.4);
}
