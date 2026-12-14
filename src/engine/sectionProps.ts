import {
  DesignInput,
  RebarItem,
  SectionPropertiesResult,
} from '../types/engineering';
import { getEffectiveDimensions, validateRebarGeometry } from './rebarLayout';

export function computeSectionProperties(
  input: DesignInput,
  bars: RebarItem[]
): SectionPropertiesResult {
  const { b, h, diameter } = getEffectiveDimensions(input);
  const { es, ec } = input.materials;
  const isCircular = input.section.shape === 'circular';

  const ag = isCircular ? (Math.PI * diameter * diameter) / 4 : b * h;
  const iz = isCircular ? (Math.PI * Math.pow(diameter, 4)) / 64 : (b * Math.pow(h, 3)) / 12;
  const iy = isCircular ? iz : (h * Math.pow(b, 3)) / 12;

  const ast = bars.reduce((sum, bar) => sum + bar.area, 0);
  const rhoG = ag > 0 ? ast / ag : 0;

  const steelCentroidY =
    ast > 0 ? bars.reduce((sum, bar) => sum + bar.area * bar.y, 0) / ast : 0;
  const steelCentroidZ =
    ast > 0 ? bars.reduce((sum, bar) => sum + bar.area * bar.z, 0) / ast : 0;

  const modularRatioN = ec > 0 ? es / ec : 1;
  const transformedArea = ag + (modularRatioN - 1) * ast;

  const transformedCentroidY =
    transformedArea > 0
      ? ((modularRatioN - 1) * bars.reduce((s, bar) => s + bar.area * bar.y, 0)) /
        transformedArea
      : 0;
  const transformedCentroidZ =
    transformedArea > 0
      ? ((modularRatioN - 1) * bars.reduce((s, bar) => s + bar.area * bar.z, 0)) /
        transformedArea
      : 0;

  const iseZ = bars.reduce((sum, bar) => sum + bar.area * bar.y * bar.y, 0);
  const iseY = bars.reduce((sum, bar) => sum + bar.area * bar.z * bar.z, 0);

  // Parallel axis theorem for transformed moment of inertia about transformed centroid
  const transformedIz =
    iz +
    ag * transformedCentroidY * transformedCentroidY +
    (modularRatioN - 1) *
      bars.reduce(
        (sum, bar) => sum + bar.area * Math.pow(bar.y - transformedCentroidY, 2),
        0
      );

  const transformedIy =
    iy +
    ag * transformedCentroidZ * transformedCentroidZ +
    (modularRatioN - 1) *
      bars.reduce(
        (sum, bar) => sum + bar.area * Math.pow(bar.z - transformedCentroidZ, 2),
        0
      );

  const rz = ag > 0 ? Math.sqrt(iz / ag) : 0;
  const ry = ag > 0 ? Math.sqrt(iy / ag) : 0;

  const rebarIssues = validateRebarGeometry(input, bars);

  return {
    ag,
    ast,
    rhoG,
    iz,
    iy,
    iseZ,
    iseY,
    modularRatioN,
    transformedArea,
    transformedIz,
    transformedIy,
    centroidY: 0,
    centroidZ: 0,
    steelCentroidY,
    steelCentroidZ,
    transformedCentroidY,
    transformedCentroidZ,
    rz,
    ry,
    rebarIssues,
  };
}
