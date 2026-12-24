import type { AtomDef, BondDef, DelocalizedDef, MoleculeDef, Vec3 } from './molecules';

export type ParseResult = { ok: true; molecule: MoleculeDef } | { ok: false; error: string };

function isVec3(v: unknown): v is Vec3 {
  return (
    Array.isArray(v) &&
    v.length === 3 &&
    v.every((n) => typeof n === 'number' && Number.isFinite(n))
  );
}

export function parseMoleculeJson(text: string): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'JSON 解析失败，请检查括号、引号与逗号。' };
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: '顶层必须是一个对象。' };
  }
  const obj = raw as Record<string, unknown>;

  const name = typeof obj.name === 'string' ? obj.name.trim() : '';
  const formula = typeof obj.formula === 'string' ? obj.formula.trim() : '';
  if (!name) return { ok: false, error: '缺少 name（分子名称）。' };
  if (!formula) return { ok: false, error: '缺少 formula（化学式）。' };

  if (!Array.isArray(obj.atoms) || obj.atoms.length === 0) {
    return { ok: false, error: 'atoms 必须是非空数组。' };
  }
  const atoms: AtomDef[] = [];
  for (let i = 0; i < obj.atoms.length; i += 1) {
    const a = obj.atoms[i] as Record<string, unknown>;
    if (!a || typeof a !== 'object') return { ok: false, error: `atoms[${i}] 不是对象。` };
    if (typeof a.el !== 'string' || a.el.length === 0) {
      return { ok: false, error: `atoms[${i}].el 必须是元素符号字符串。` };
    }
    if (!isVec3(a.pos)) {
      return { ok: false, error: `atoms[${i}].pos 必须是三个数字组成的数组。` };
    }
    atoms.push({
      el: a.el,
      pos: [a.pos[0], a.pos[1], a.pos[2]],
      charge: typeof a.charge === 'string' ? a.charge : undefined,
    });
  }

  const bonds: BondDef[] = [];
  if (obj.bonds !== undefined) {
    if (!Array.isArray(obj.bonds)) return { ok: false, error: 'bonds 必须是数组。' };
    for (let i = 0; i < obj.bonds.length; i += 1) {
      const b = obj.bonds[i] as Record<string, unknown>;
      if (!b || typeof b !== 'object') return { ok: false, error: `bonds[${i}] 不是对象。` };
      const a = Number(b.a);
      const c = Number(b.b);
      if (!Number.isInteger(a) || !Number.isInteger(c)) {
        return { ok: false, error: `bonds[${i}] 的 a / b 必须是原子下标整数。` };
      }
      if (a === c || a < 0 || c < 0 || a >= atoms.length || c >= atoms.length) {
        return { ok: false, error: `bonds[${i}] 的下标越界或指向同一个原子。` };
      }
      const pi = typeof b.pi === 'number' ? Math.max(0, Math.min(2, Math.round(b.pi))) : 0;
      let piNormals: Vec3[] | undefined;
      if (Array.isArray(b.piNormals)) {
        const normals = b.piNormals.filter(isVec3);
        if (normals.length > 0) piNormals = normals.map((n) => [n[0], n[1], n[2]] as Vec3);
      }
      bonds.push({
        a,
        b: c,
        pi,
        piNormals,
        order: typeof b.order === 'number' ? b.order : pi > 0 ? pi + 1 : 1,
      });
    }
  }

  const delocalized: DelocalizedDef[] = [];
  if (Array.isArray(obj.delocalized)) {
    for (let i = 0; i < obj.delocalized.length; i += 1) {
      const d = obj.delocalized[i] as Record<string, unknown>;
      if (!d || typeof d !== 'object') continue;
      const idx = Array.isArray(d.atoms) ? d.atoms.map(Number) : [];
      if (idx.length < 3 || idx.some((n) => !Number.isInteger(n) || n < 0 || n >= atoms.length)) {
        return { ok: false, error: `delocalized[${i}].atoms 至少需要 3 个合法的原子下标。` };
      }
      const kind = d.kind === 'ring' ? 'ring' : 'chain';
      delocalized.push({
        atoms: idx,
        kind,
        electrons: typeof d.electrons === 'number' ? d.electrons : 6,
        label: typeof d.label === 'string' && d.label ? d.label : '离域 π 键',
        normal: isVec3(d.normal) ? [d.normal[0], d.normal[1], d.normal[2]] : [0, 0, 1],
      });
    }
  }

  const molecule: MoleculeDef = {
    id: `custom-${Date.now().toString(36)}`,
    name,
    formula,
    category: obj.category === 'element' ? 'element' : 'compound',
    kindLabel: typeof obj.kindLabel === 'string' && obj.kindLabel ? obj.kindLabel : '自定义分子',
    atoms,
    bonds,
    delocalized: delocalized.length > 0 ? delocalized : undefined,
    bondLength: typeof obj.bondLength === 'string' ? obj.bondLength : '—',
    bondAngle: typeof obj.bondAngle === 'string' ? obj.bondAngle : undefined,
    polarity: obj.polarity === 'polar' ? 'polar' : 'nonpolar',
    orbital: typeof obj.orbital === 'string' && obj.orbital ? obj.orbital : '原子轨道',
    summary:
      typeof obj.summary === 'string' && obj.summary
        ? obj.summary
        : '由导入的素材生成的分子模型，可在三维视图中旋转观察。',
    notes: Array.isArray(obj.notes) ? obj.notes.filter((n): n is string => typeof n === 'string') : [],
    custom: true,
  };

  return { ok: true, molecule };
}

export const IMPORT_SAMPLE = JSON.stringify(
  {
    name: '甲醛',
    formula: 'HCHO',
    category: 'compound',
    kindLabel: '有机化合物',
    atoms: [
      { el: 'C', pos: [0, 0.42, 0] },
      { el: 'O', pos: [0, -0.82, 0] },
      { el: 'H', pos: [0.94, 1.0, 0] },
      { el: 'H', pos: [-0.94, 1.0, 0] },
    ],
    bonds: [
      { a: 0, b: 1, pi: 1, order: 2, piNormals: [[0, 0, 1]] },
      { a: 0, b: 2, pi: 0, order: 1 },
      { a: 0, b: 3, pi: 0, order: 1 },
    ],
    bondLength: 'C=O 1.21 Å / C–H 1.10 Å',
    bondAngle: '≈120°',
    polarity: 'polar',
    orbital: 'sp²–sp²',
    summary: '碳原子与氧原子之间形成一个 σ 键和一个定域 π 键，构成平面三角形的羰基结构。',
    notes: ['1 个 C=O 的 σ 键 + 1 个定域 π 键', '2 个 C–H σ 键', 'π 电子云分布在分子平面的上下两侧'],
  },
  null,
  2,
);
