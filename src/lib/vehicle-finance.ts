/** Cálculos de costos y utilidad compartidos entre servidor y cliente. */

interface PartLike {
  unitCost: number;
  unitPrice: number | null;
  quantity: number;
}

/** Lo que le costó al taller (invertido en piezas). */
export function partsCost(parts: PartLike[]): number {
  return parts.reduce((sum, p) => sum + p.unitCost * p.quantity, 0);
}

/** Lo que se le cobra al cliente por las piezas (precio, o costo si no hay precio). */
export function partsPrice(parts: PartLike[]): number {
  return parts.reduce((sum, p) => sum + (p.unitPrice ?? p.unitCost) * p.quantity, 0);
}

/** Total estimado: piezas al precio del cliente + mano de obra. */
export function estimatedTotal(parts: PartLike[], laborCost: number): number {
  return partsPrice(parts) + laborCost;
}

/** Utilidad = lo cobrado (o el estimado si aún no se cobra) menos el costo de las piezas. */
export function profit(
  parts: PartLike[],
  laborCost: number,
  chargedTotal: number | null,
): { revenue: number; cost: number; profit: number; margin: number | null } {
  const revenue = chargedTotal ?? estimatedTotal(parts, laborCost);
  const cost = partsCost(parts);
  const result = revenue - cost;
  return { revenue, cost, profit: result, margin: revenue > 0 ? result / revenue : null };
}
