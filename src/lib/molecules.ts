export type Vec3 = [number, number, number];

export interface AtomDef {
  el: string;
  pos: Vec3;
  /** 可选的部分电荷标注，如 δ+ / δ− */
  charge?: string;
}

export interface BondDef {
  a: number;
  b: number;
  /** 定域 π 键数量：0 = 仅 σ 键，1 = 双键，2 = 三键 */
  pi?: number;
  /** π 电子云所在平面的法向（缺省时按分子平面自动推算） */
  piNormals?: Vec3[];
  /** 键级标注（1 / 1.5 / 2 / 3） */
  order?: number;
}

export interface DelocalizedDef {
  atoms: number[];
  kind: 'ring' | 'chain';
  electrons: number;
  label: string;
  normal?: Vec3;
}

export interface MoleculeDef {
  id: string;
  name: string;
  formula: string;
  category: 'element' | 'compound';
  kindLabel: string;
  atoms: AtomDef[];
  bonds: BondDef[];
  delocalized?: DelocalizedDef[];
  bondLength: string;
  bondAngle?: string;
  polarity: 'nonpolar' | 'polar';
  /** 轨道重叠方式，用于成键动画文案 */
  orbital: string;
  summary: string;
  notes: string[];
  custom?: boolean;
}

/* ------------------------------------------------------------------ */
/* 几何小工具：用于程序化生成 1,3-丁二烯的坐标                          */
/* ------------------------------------------------------------------ */

type Vec2 = [number, number];

const rot2 = (v: Vec2, deg: number): Vec2 => {
  const r = (deg * Math.PI) / 180;
  return [v[0] * Math.cos(r) - v[1] * Math.sin(r), v[0] * Math.sin(r) + v[1] * Math.cos(r)];
};
const add2 = (a: Vec2, b: Vec2): Vec2 => [a[0] + b[0], a[1] + b[1]];
const mul2 = (a: Vec2, k: number): Vec2 => [a[0] * k, a[1] * k];
const norm2 = (a: Vec2): Vec2 => {
  const len = Math.hypot(a[0], a[1]) || 1;
  return [a[0] / len, a[1] / len];
};
const to3 = (a: Vec2): Vec3 => [a[0], a[1], 0];

function buildButadiene(): MoleculeDef {
  const c2: Vec2 = [-0.735, 0];
  const c3: Vec2 = [0.735, 0];
  const c1 = add2(c2, mul2(rot2([1, 0], 123), 1.34));
  const c4 = add2(c3, mul2(rot2([-1, 0], 123), 1.47));

  const atoms: AtomDef[] = [
    { el: 'C', pos: to3(c1) },
    { el: 'C', pos: to3(c2) },
    { el: 'C', pos: to3(c3) },
    { el: 'C', pos: to3(c4) },
  ];
  const bonds: BondDef[] = [
    { a: 0, b: 1, pi: 1, order: 2, piNormals: [[0, 0, 1]] },
    { a: 1, b: 2, pi: 0, order: 1 },
    { a: 2, b: 3, pi: 1, order: 2, piNormals: [[0, 0, 1]] },
  ];

  const pushH = (pos: Vec2, from: number) => {
    atoms.push({ el: 'H', pos: to3(pos) });
    bonds.push({ a: from, b: atoms.length - 1, pi: 0, order: 1 });
  };

  // 端位 CH2：两个氢与 C-C 键方向成 ±120°
  const hLen = 1.09;
  const dirC1 = norm2(add2(c2, mul2(c1, -1)));
  pushH(add2(c1, mul2(rot2(dirC1, 120), hLen)), 0);
  pushH(add2(c1, mul2(rot2(dirC1, -120), hLen)), 0);
  const dirC4 = norm2(add2(c3, mul2(c4, -1)));
  pushH(add2(c4, mul2(rot2(dirC4, 120), hLen)), 3);
  pushH(add2(c4, mul2(rot2(dirC4, -120), hLen)), 3);

  // 中间 CH：一个氢沿两键的角平分线反方向
  const u21 = norm2(add2(c1, mul2(c2, -1)));
  const u23 = norm2(add2(c3, mul2(c2, -1)));
  pushH(add2(c2, mul2(norm2(add2(u21, u23)), -hLen)), 1);
  const u32 = norm2(add2(c2, mul2(c3, -1)));
  const u34 = norm2(add2(c4, mul2(c3, -1)));
  pushH(add2(c3, mul2(norm2(add2(u32, u34)), -hLen)), 2);

  return {
    id: 'butadiene',
    name: '1,3-丁二烯',
    formula: 'C₄H₆',
    category: 'compound',
    kindLabel: '共轭二烯',
    atoms,
    bonds,
    delocalized: [
      {
        atoms: [0, 1, 2, 3],
        kind: 'chain',
        electrons: 4,
        label: 'Π₄⁴ 共轭大 π 键',
        normal: [0, 0, 1],
      },
    ],
    bondLength: 'C=C 1.34 Å / C–C 1.47 Å',
    bondAngle: '≈123°',
    polarity: 'nonpolar',
    orbital: 'sp²–sp²',
    summary:
      '四个碳原子都在同一平面内，每个碳剩下的一个 p 轨道彼此平行，四个 p 轨道连续重叠，形成跨 4 个碳原子的共轭大 π 键。',
    notes: [
      '2 个 σ 键（C=C）+ 1 个 σ 键（C–C）+ 6 个 C–H σ 键',
      '4 个 p 电子在 4 个碳上离域，键长出现平均化趋势',
      '共轭体系比孤立的双键更稳定，电子云沿碳链连续分布',
    ],
  };
}

function buildBenzene(): MoleculeDef {
  const R = 1.39;
  const RH = 2.47;
  const atoms: AtomDef[] = [];
  const bonds: BondDef[] = [];
  for (let i = 0; i < 6; i += 1) {
    const a = (Math.PI / 3) * i;
    atoms.push({ el: 'C', pos: [Math.cos(a) * R, Math.sin(a) * R, 0] });
  }
  for (let i = 0; i < 6; i += 1) {
    const a = (Math.PI / 3) * i;
    atoms.push({ el: 'H', pos: [Math.cos(a) * RH, Math.sin(a) * RH, 0] });
  }
  for (let i = 0; i < 6; i += 1) {
    bonds.push({ a: i, b: (i + 1) % 6, pi: 0, order: 1.5 });
    bonds.push({ a: i, b: i + 6, pi: 0, order: 1 });
  }
  return {
    id: 'benzene',
    name: '苯',
    formula: 'C₆H₆',
    category: 'compound',
    kindLabel: '芳香烃',
    atoms,
    bonds,
    delocalized: [
      {
        atoms: [0, 1, 2, 3, 4, 5],
        kind: 'ring',
        electrons: 6,
        label: 'Π₆⁶ 大 π 键',
        normal: [0, 0, 1],
      },
    ],
    bondLength: 'C–C 1.39 Å（介于单键与双键之间）',
    bondAngle: '120°',
    polarity: 'nonpolar',
    orbital: 'sp²–sp²',
    summary:
      '六个碳原子构成平面正六边形，每个碳各提供一个垂直于环平面的 p 轨道，六个 p 轨道首尾相接形成闭合的离域 π 电子云，像两个"面包圈"扣在环的上下方。',
    notes: [
      '6 个 C–C σ 键 + 6 个 C–H σ 键 + 1 个 Π₆⁶ 离域 π 键',
      '6 个 π 电子不属于任何一对碳，而是均匀分布在整个环上',
      '所以苯的六个 C–C 键长完全相等，不存在交替的单双键',
    ],
  };
}

export const MOLECULES: MoleculeDef[] = [
  {
    id: 'h2',
    name: '氢气',
    formula: 'H₂',
    category: 'element',
    kindLabel: '双原子单质',
    atoms: [
      { el: 'H', pos: [-0.37, 0, 0] },
      { el: 'H', pos: [0.37, 0, 0] },
    ],
    bonds: [{ a: 0, b: 1, pi: 0, order: 1 }],
    bondLength: '0.74 Å',
    bondAngle: '—',
    polarity: 'nonpolar',
    orbital: '1s–1s',
    summary:
      '两个氢原子各拿出一个 1s 轨道和 1 个电子，自旋方向相反地配对，两个球形的 1s 电子云沿核间连线"头碰头"重叠，形成最简单的 σ 键。',
    notes: ['1 个 σ 键（1s–1s 重叠）', '键能 436 kJ/mol，是最短的共价键之一', '电子云呈轴对称分布，可绕键轴自由旋转'],
  },
  {
    id: 'cl2',
    name: '氯气',
    formula: 'Cl₂',
    category: 'element',
    kindLabel: '双原子单质',
    atoms: [
      { el: 'Cl', pos: [-0.99, 0, 0] },
      { el: 'Cl', pos: [0.99, 0, 0] },
    ],
    bonds: [{ a: 0, b: 1, pi: 0, order: 1 }],
    bondLength: '1.99 Å',
    bondAngle: '—',
    polarity: 'nonpolar',
    orbital: '3p–3p',
    summary:
      '两个氯原子各用一个含单电子的 3p 轨道相互靠近，沿键轴方向重叠形成 σ 键。由于 3p 轨道本身较长，重叠程度不如氢分子，键能偏低。',
    notes: ['1 个 σ 键（3p–3p 头碰头重叠）', '键能 243 kJ/mol，键能较小因而氯气活泼', '轨道形状导致电子云呈哑铃状'],
  },
  {
    id: 'o2',
    name: '氧气',
    formula: 'O₂',
    category: 'element',
    kindLabel: '双原子单质',
    atoms: [
      { el: 'O', pos: [-0.605, 0, 0] },
      { el: 'O', pos: [0.605, 0, 0] },
    ],
    bonds: [{ a: 0, b: 1, pi: 1, order: 2, piNormals: [[0, 1, 0]] }],
    bondLength: '1.21 Å',
    bondAngle: '—',
    polarity: 'nonpolar',
    orbital: 'sp²–sp²',
    summary:
      '氧原子之间先沿键轴方向形成一个 σ 键，剩下的两个 p 轨道在垂直于键轴的方向"肩并肩"重叠，形成 1 个定域 π 键，电子云分布在键轴上下两侧。',
    notes: ['1 个 σ 键 + 1 个定域 π 键', 'π 电子云分成上下两瓣，呈镜面对称', 'π 键重叠程度小于 σ 键，因此更易断裂'],
  },
  {
    id: 'n2',
    name: '氮气',
    formula: 'N₂',
    category: 'element',
    kindLabel: '双原子单质',
    atoms: [
      { el: 'N', pos: [-0.55, 0, 0] },
      { el: 'N', pos: [0.55, 0, 0] },
    ],
    bonds: [{ a: 0, b: 1, pi: 2, order: 3, piNormals: [[0, 1, 0]] }],
    bondLength: '1.10 Å',
    bondAngle: '—',
    polarity: 'nonpolar',
    orbital: 'sp–sp',
    summary:
      '两个氮原子之间形成 1 个 σ 键和 2 个互相垂直的定域 π 键，共 3 对共用电子，构成键能极高的三键结构。',
    notes: ['1 个 σ 键 + 2 个互相垂直的定域 π 键', '两组 π 电子云像两个互相穿插的"蝴蝶结"', '键能 946 kJ/mol，是氮气化学性质稳定的原因'],
  },
  {
    id: 'o3',
    name: '臭氧',
    formula: 'O₃',
    category: 'element',
    kindLabel: '多原子单质',
    atoms: [
      { el: 'O', pos: [-1.088, 0.669, 0], charge: 'δ−' },
      { el: 'O', pos: [0, 0, 0], charge: 'δ+' },
      { el: 'O', pos: [1.088, 0.669, 0], charge: 'δ−' },
    ],
    bonds: [
      { a: 1, b: 0, pi: 0, order: 1.5 },
      { a: 1, b: 2, pi: 0, order: 1.5 },
    ],
    delocalized: [
      { atoms: [0, 1, 2], kind: 'chain', electrons: 4, label: 'Π₃⁴ 离域 π 键', normal: [0, 0, 1] },
    ],
    bondLength: '1.28 Å（两条键等长）',
    bondAngle: '116.8°',
    polarity: 'polar',
    orbital: 'sp²–sp²',
    summary:
      '中心氧原子提供 2 个电子、两侧氧原子各提供 1 个电子，共 4 个 π 电子在 3 个氧原子上离域，形成 Π₃⁴ 大 π 键，两条 O–O 键因此完全等价。',
    notes: ['2 个 O–O σ 键 + 1 个 Π₃⁴ 离域 π 键', 'π 电子云覆盖整个折线形的 O₃ 骨架', '两条键长相等，均为 1.28 Å'],
  },
  {
    id: 'hcl',
    name: '氯化氢',
    formula: 'HCl',
    category: 'compound',
    kindLabel: '无机化合物',
    atoms: [
      { el: 'H', pos: [-0.635, 0, 0], charge: 'δ+' },
      { el: 'Cl', pos: [0.635, 0, 0], charge: 'δ−' },
    ],
    bonds: [{ a: 0, b: 1, pi: 0, order: 1 }],
    bondLength: '1.27 Å',
    bondAngle: '—',
    polarity: 'polar',
    orbital: '1s–3p',
    summary:
      '氢的 1s 轨道与氯的 3p 轨道头碰头重叠形成 σ 键。由于氯的电负性远大于氢，共用电子对偏向氯一侧，电子云不再对称。',
    notes: ['1 个 σ 键（1s–3p 重叠）', '极性共价键：共用电子对偏向氯原子', '电子云重心偏移，形成 δ+ / δ− 两端'],
  },
  {
    id: 'h2o',
    name: '水',
    formula: 'H₂O',
    category: 'compound',
    kindLabel: '无机化合物',
    atoms: [
      { el: 'O', pos: [0, 0, 0], charge: 'δ−' },
      { el: 'H', pos: [0.759, -0.588, 0], charge: 'δ+' },
      { el: 'H', pos: [-0.759, -0.588, 0], charge: 'δ+' },
    ],
    bonds: [
      { a: 0, b: 1, pi: 0, order: 1 },
      { a: 0, b: 2, pi: 0, order: 1 },
    ],
    bondLength: '0.96 Å',
    bondAngle: '104.5°',
    polarity: 'polar',
    orbital: 'sp³–1s',
    summary:
      '氧原子用两个含单电子的 sp³ 杂化轨道分别与两个氢的 1s 轨道重叠，形成两个 O–H σ 键。两对孤对电子占据另外两个方向，把键角压缩到 104.5°。',
    notes: ['2 个 O–H σ 键（sp³–1s 重叠）', 'V 形结构，键角 104.5°（小于 109.5°）', '极性分子：氧端 δ−，两个氢端 δ+'],
  },
  {
    id: 'nh3',
    name: '氨',
    formula: 'NH₃',
    category: 'compound',
    kindLabel: '无机化合物',
    atoms: [
      { el: 'N', pos: [0, 0, 0], charge: 'δ−' },
      { el: 'H', pos: [0.94, -0.38, 0], charge: 'δ+' },
      { el: 'H', pos: [-0.47, -0.38, 0.814], charge: 'δ+' },
      { el: 'H', pos: [-0.47, -0.38, -0.814], charge: 'δ+' },
    ],
    bonds: [
      { a: 0, b: 1, pi: 0, order: 1 },
      { a: 0, b: 2, pi: 0, order: 1 },
      { a: 0, b: 3, pi: 0, order: 1 },
    ],
    bondLength: '1.01 Å',
    bondAngle: '107°',
    polarity: 'polar',
    orbital: 'sp³–1s',
    summary:
      '氮原子用三个 sp³ 杂化轨道与三个氢原子的 1s 轨道重叠，形成三个 σ 键；第四组杂化轨道被孤对电子占据，构成三角锥形结构。',
    notes: ['3 个 N–H σ 键（sp³–1s 重叠）', '三角锥形，键角 107°', '孤对电子位于锥顶，使氨分子能接受质子'],
  },
  {
    id: 'ch4',
    name: '甲烷',
    formula: 'CH₄',
    category: 'compound',
    kindLabel: '有机化合物',
    atoms: [
      { el: 'C', pos: [0, 0, 0] },
      { el: 'H', pos: [0.629, 0.629, 0.629] },
      { el: 'H', pos: [0.629, -0.629, -0.629] },
      { el: 'H', pos: [-0.629, 0.629, -0.629] },
      { el: 'H', pos: [-0.629, -0.629, 0.629] },
    ],
    bonds: [
      { a: 0, b: 1, pi: 0, order: 1 },
      { a: 0, b: 2, pi: 0, order: 1 },
      { a: 0, b: 3, pi: 0, order: 1 },
      { a: 0, b: 4, pi: 0, order: 1 },
    ],
    bondLength: '1.09 Å',
    bondAngle: '109.5°',
    polarity: 'nonpolar',
    orbital: 'sp³–1s',
    summary:
      '碳原子 2s 与三个 2p 轨道杂化成四个能量相同的 sp³ 轨道，指向正四面体的四个顶点，分别与四个氢原子的 1s 轨道重叠，形成四个完全等价的 σ 键。',
    notes: ['4 个等价 C–H σ 键（sp³–1s 重叠）', '正四面体，键角 109.5°', '分子高度对称，整体无极性'],
  },
  {
    id: 'co2',
    name: '二氧化碳',
    formula: 'CO₂',
    category: 'compound',
    kindLabel: '无机化合物',
    atoms: [
      { el: 'C', pos: [0, 0, 0] },
      { el: 'O', pos: [1.16, 0, 0], charge: 'δ−' },
      { el: 'O', pos: [-1.16, 0, 0], charge: 'δ−' },
    ],
    bonds: [
      { a: 0, b: 1, pi: 1, order: 2, piNormals: [[0, 1, 0]] },
      { a: 0, b: 2, pi: 1, order: 2, piNormals: [[0, 0, 1]] },
    ],
    bondLength: '1.16 Å',
    bondAngle: '180°',
    polarity: 'nonpolar',
    orbital: 'sp–sp',
    summary:
      '碳原子 sp 杂化后与两个氧原子分别形成 σ 键，碳上剩余的两个 p 轨道互相垂直，分别与左右两个氧原子形成两个互相垂直的定域 π 键。',
    notes: ['2 个 σ 键 + 2 个互相垂直的定域 π 键', '直线形，键角 180°', '两组 π 电子云分别位于两个互相垂直的平面内'],
  },
  {
    id: 'c2h4',
    name: '乙烯',
    formula: 'C₂H₄',
    category: 'compound',
    kindLabel: '有机化合物',
    atoms: [
      { el: 'C', pos: [-0.665, 0, 0] },
      { el: 'C', pos: [0.665, 0, 0] },
      { el: 'H', pos: [-1.23, 0.93, 0] },
      { el: 'H', pos: [-1.23, -0.93, 0] },
      { el: 'H', pos: [1.23, 0.93, 0] },
      { el: 'H', pos: [1.23, -0.93, 0] },
    ],
    bonds: [
      { a: 0, b: 1, pi: 1, order: 2, piNormals: [[0, 0, 1]] },
      { a: 0, b: 2, pi: 0, order: 1 },
      { a: 0, b: 3, pi: 0, order: 1 },
      { a: 1, b: 4, pi: 0, order: 1 },
      { a: 1, b: 5, pi: 0, order: 1 },
    ],
    bondLength: 'C=C 1.33 Å / C–H 1.09 Å',
    bondAngle: '≈121°',
    polarity: 'nonpolar',
    orbital: 'sp²–sp²',
    summary:
      '两个碳原子各以 sp² 杂化轨道头碰头重叠形成 σ 键，各自剩下一个未参与杂化的 p 轨道垂直于分子平面，两个 p 轨道侧面重叠形成 1 个定域 π 键。',
    notes: ['1 个 C=C 的 σ 键 + 1 个定域 π 键 + 4 个 C–H σ 键', '六个原子共平面，π 电子云分布在平面上下两侧', 'π 键不能自由旋转，因此存在顺反异构'],
  },
  {
    id: 'c2h2',
    name: '乙炔',
    formula: 'C₂H₂',
    category: 'compound',
    kindLabel: '有机化合物',
    atoms: [
      { el: 'C', pos: [-0.6, 0, 0] },
      { el: 'C', pos: [0.6, 0, 0] },
      { el: 'H', pos: [-1.66, 0, 0] },
      { el: 'H', pos: [1.66, 0, 0] },
    ],
    bonds: [
      { a: 0, b: 1, pi: 2, order: 3, piNormals: [[0, 1, 0]] },
      { a: 0, b: 2, pi: 0, order: 1 },
      { a: 1, b: 3, pi: 0, order: 1 },
    ],
    bondLength: 'C≡C 1.20 Å / C–H 1.06 Å',
    bondAngle: '180°',
    polarity: 'nonpolar',
    orbital: 'sp–sp',
    summary:
      '碳原子 sp 杂化，两个碳之间形成 1 个 σ 键，剩余的两对 p 轨道分别沿两个互相垂直的方向侧面重叠，形成 2 个定域 π 键，构成直线形分子。',
    notes: ['1 个 σ 键 + 2 个互相垂直的定域 π 键', '四个原子共直线，键角 180°', '两组 π 电子云围绕键轴形成圆筒状分布'],
  },
];

// 苯与 1,3-丁二烯的原子坐标由几何函数生成
MOLECULES.push(buildBenzene(), buildButadiene());

export function findMolecule(id: string): MoleculeDef | undefined {
  return MOLECULES.find((m) => m.id === id);
}

/** 汇总一个分子包含的键型标签 */
export function bondTypeTags(mol: MoleculeDef): Array<'sigma' | 'pi-local' | 'pi-delocalized'> {
  const tags: Array<'sigma' | 'pi-local' | 'pi-delocalized'> = [];
  if (mol.bonds.length > 0) tags.push('sigma');
  if (mol.bonds.some((b) => (b.pi ?? 0) > 0)) tags.push('pi-local');
  if (mol.delocalized && mol.delocalized.length > 0) tags.push('pi-delocalized');
  return tags;
}
