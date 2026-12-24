export interface ElementInfo {
  symbol: string;
  name: string;
  color: string;
  /** 显示用球半径（与键长同一单位，1 单位 ≈ 1 Å） */
  radius: number;
  atomicNumber: number;
}

export const ELEMENTS: Record<string, ElementInfo> = {
  H: { symbol: 'H', name: '氢', color: '#E6EDF0', radius: 0.3, atomicNumber: 1 },
  C: { symbol: 'C', name: '碳', color: '#6C7A85', radius: 0.46, atomicNumber: 6 },
  N: { symbol: 'N', name: '氮', color: '#5B8DEF', radius: 0.44, atomicNumber: 7 },
  O: { symbol: 'O', name: '氧', color: '#E2574C', radius: 0.42, atomicNumber: 8 },
  F: { symbol: 'F', name: '氟', color: '#8FD9A8', radius: 0.38, atomicNumber: 9 },
  S: { symbol: 'S', name: '硫', color: '#E3C24A', radius: 0.62, atomicNumber: 16 },
  Cl: { symbol: 'Cl', name: '氯', color: '#7FCB7F', radius: 0.6, atomicNumber: 17 },
  Br: { symbol: 'Br', name: '溴', color: '#C1704A', radius: 0.68, atomicNumber: 35 },
};

export const DEFAULT_ELEMENT: ElementInfo = {
  symbol: 'X',
  name: '未知',
  color: '#9AA8AC',
  radius: 0.45,
  atomicNumber: 0,
};

export function getElement(symbol: string): ElementInfo {
  return ELEMENTS[symbol] ?? { ...DEFAULT_ELEMENT, symbol };
}
