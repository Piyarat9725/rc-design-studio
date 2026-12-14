import {
  DesignInput,
  RebarItem,
  RebarLayoutConfig,
  RebarValidationIssue,
} from '../types/engineering';
import { barAreaFromDiameter, roundTo } from './units';

export function getEffectiveDimensions(input: DesignInput) {
  const { section } = input;
  if (section.shape === 'square') {
    return { b: section.b, h: section.b, diameter: section.b };
  }
  if (section.shape === 'circular') {
    return { b: section.diameter, h: section.diameter, diameter: section.diameter };
  }
  return { b: section.b, h: section.h, diameter: section.diameter };
}

export function generateBarsFromConfig(
  input: DesignInput,
  overrideConfig?: RebarLayoutConfig
): RebarItem[] {
  const cfg = overrideConfig ?? input.layoutConfig;
  const { materials } = input;
  const { b, h, diameter: secDiam } = getEffectiveDimensions(input);
  const dBar = materials.barDiameter;
  const area = roundTo(barAreaFromDiameter(dBar, input.unitSystem), 4);
  const dPrime = materials.cover + materials.tieDiameter + dBar / 2;

  const yMax = Math.max(0, h / 2 - dPrime);
  const zMax = Math.max(0, b / 2 - dPrime);

  const items: RebarItem[] = [];
  let no = 1;

  const pushBar = (y: number, z: number) => {
    items.push({
      id: `bar-${no}`,
      barNo: no++,
      diameter: dBar,
      area,
      y: roundTo(y, 4),
      z: roundTo(z, 4),
    });
  };

  if (cfg.mode === 'circular' || input.section.shape === 'circular') {
    const count = Math.max(
      4,
      cfg.mode === 'circular' ? cfg.circularCount : materials.numBars
    );
    const rRing = Math.max(0, secDiam / 2 - dPrime);
    for (let i = 0; i < count; i++) {
      const theta = (2 * Math.PI * i) / count;
      pushBar(rRing * Math.cos(theta), rRing * Math.sin(theta));
    }
    return items;
  }

  if (cfg.mode === 'two_face') {
    const nTop = Math.max(2, cfg.barsTop);
    const nBot = Math.max(2, cfg.barsBottom);
    for (let i = 0; i < nTop; i++) {
      const z = nTop === 1 ? 0 : -zMax + (2 * zMax * i) / (nTop - 1);
      pushBar(yMax, z);
    }
    for (let i = 0; i < nBot; i++) {
      const z = nBot === 1 ? 0 : -zMax + (2 * zMax * i) / (nBot - 1);
      pushBar(-yMax, z);
    }
    return items;
  }

  if (cfg.mode === 'unequal_spacing') {
    // Parse Y levels from comma-separated list, or build top + bottom + unequal offset levels
    const rawTokens = cfg.unequalEdgeOffsets
      .split(',')
      .map((s) => parseFloat(s.trim()))
      .filter((v) => Number.isFinite(v));
    const yLevels =
      rawTokens.length >= 2 ? rawTokens : [yMax, yMax * 0.4, -yMax * 0.4, -yMax];

    yLevels.forEach((yVal, idx) => {
      const isOuter = idx === 0 || idx === yLevels.length - 1;
      const count = isOuter ? Math.max(2, cfg.barsTop) : 2;
      for (let i = 0; i < count; i++) {
        const z = count === 1 ? 0 : -zMax + (2 * zMax * i) / (count - 1);
        pushBar(yVal, z);
      }
    });
    return items;
  }

  if (cfg.mode === 'layer_based') {
    // Format: "count@y, count@y, ..."
    const parts = cfg.layerSpec
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);
    for (const part of parts) {
      const [cntStr, yStr] = part.split('@');
      const cnt = Math.max(1, parseInt(cntStr ?? '2', 10) || 2);
      const yVal = parseFloat(yStr ?? '0');
      if (!Number.isFinite(yVal)) continue;
      for (let i = 0; i < cnt; i++) {
        const z = cnt === 1 ? 0 : -zMax + (2 * zMax * i) / (cnt - 1);
        pushBar(yVal, z);
      }
    }
    if (items.length > 0) return items;
  }

  // Default: rectangular_perimeter
  const nTop = Math.max(2, cfg.barsTop);
  const nBot = Math.max(2, cfg.barsBottom);
  const nLeft = Math.max(0, cfg.barsLeft);
  const nRight = Math.max(0, cfg.barsRight);

  // Top row (from -zMax to +zMax)
  for (let i = 0; i < nTop; i++) {
    const z = nTop === 1 ? 0 : -zMax + (2 * zMax * i) / (nTop - 1);
    pushBar(yMax, z);
  }
  // Intermediate rows (left & right)
  const midRows = Math.max(nLeft, nRight);
  for (let r = 1; r <= midRows; r++) {
    const y = yMax - (2 * yMax * r) / (midRows + 1);
    if (r <= nLeft) pushBar(y, -zMax);
    if (r <= nRight) pushBar(y, zMax);
  }
  // Bottom row
  for (let i = 0; i < nBot; i++) {
    const z = nBot === 1 ? 0 : -zMax + (2 * zMax * i) / (nBot - 1);
    pushBar(-yMax, z);
  }

  return items;
}

export function rotateBars90(bars: RebarItem[]): RebarItem[] {
  return bars.map((bar, idx) => ({
    ...bar,
    barNo: idx + 1,
    y: roundTo(-bar.z, 4),
    z: roundTo(bar.y, 4),
  }));
}

export function validateRebarGeometry(
  input: DesignInput,
  bars: RebarItem[]
): RebarValidationIssue[] {
  const issues: RebarValidationIssue[] = [];
  const isSI = input.unitSystem === 'SI';
  const { b, h, diameter: secDiam } = getEffectiveDimensions(input);
  const { cover, tieDiameter, tieType } = input.materials;

  const minBarsRequired = tieType === 'spiral' ? 6 : 4;
  if (bars.length < minBarsRequired) {
    issues.push({
      severity: 'error',
      code: 'min_bars',
      message: `จำนวนเหล็กเสริม (${bars.length} เส้น) น้อยกว่าเกณฑ์ขั้นต่ำ ${minBarsRequired} เส้นตาม ACI 318-19 §10.7.3.1`,
    });
  }

  const minClearSpacingReq = isSI ? 40 : 1.5;

  for (let i = 0; i < bars.length; i++) {
    const bar = bars[i];
    const rBar = bar.diameter / 2;

    if (input.section.shape === 'circular') {
      const distFromCenter = Math.hypot(bar.y, bar.z);
      const R = secDiam / 2;
      if (distFromCenter + rBar > R + 1e-6) {
        issues.push({
          severity: 'error',
          barNo: bar.barNo,
          code: 'outside',
          message: `เหล็กเส้นที่ #${bar.barNo} อยู่นอกหน้าตัดวงกลม`,
        });
      } else if (distFromCenter + rBar > R - cover - tieDiameter + 1e-4) {
        issues.push({
          severity: 'warning',
          barNo: bar.barNo,
          code: 'cover',
          message: `เหล็กเส้นที่ #${bar.barNo} ระยะหุ้มน้อยกว่า Cover + Tie ที่กำหนด`,
        });
      }
    } else {
      const halfH = h / 2;
      const halfB = b / 2;
      if (Math.abs(bar.y) + rBar > halfH + 1e-6 || Math.abs(bar.z) + rBar > halfB + 1e-6) {
        issues.push({
          severity: 'error',
          barNo: bar.barNo,
          code: 'outside',
          message: `เหล็กเส้นที่ #${bar.barNo} (Y=${roundTo(bar.y, 2)}, Z=${roundTo(bar.z, 2)}) อยู่นอกขอบหน้าตัด`,
        });
      } else if (
        Math.abs(bar.y) + rBar > halfH - cover - tieDiameter + 1e-4 ||
        Math.abs(bar.z) + rBar > halfB - cover - tieDiameter + 1e-4
      ) {
        issues.push({
          severity: 'warning',
          barNo: bar.barNo,
          code: 'cover',
          message: `เหล็กเส้นที่ #${bar.barNo} ละเมิดระยะหุ้มคอนกรีต (Cover = ${cover})`,
        });
      }
    }

    for (let j = i + 1; j < bars.length; j++) {
      const b2 = bars[j];
      const dist = Math.hypot(bar.y - b2.y, bar.z - b2.z);
      const sumR = (bar.diameter + b2.diameter) / 2;
      const clearDist = dist - sumR;
      const minSpacing = Math.max(minClearSpacingReq, 1.5 * Math.max(bar.diameter, b2.diameter));

      if (clearDist < -1e-4) {
        issues.push({
          severity: 'error',
          barNo: bar.barNo,
          code: 'overlap',
          message: `เหล็กเส้นที่ #${bar.barNo} และ #${b2.barNo} ซ้อนทับกัน`,
        });
      } else if (clearDist < minSpacing - 1e-3) {
        issues.push({
          severity: 'warning',
          barNo: bar.barNo,
          code: 'spacing',
          message: `ระยะห่างสุทธิระหว่าง #${bar.barNo} และ #${b2.barNo} (${roundTo(clearDist, 2)}) น้อยกว่าเกณฑ์ ACI 318-19 §25.2.3 (${roundTo(minSpacing, 2)})`,
        });
      }
    }
  }

  return issues;
}
