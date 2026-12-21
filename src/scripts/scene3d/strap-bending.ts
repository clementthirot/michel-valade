/**
 * Flexion élastique de la bandoulière : énergie = somme des (p[i-1] - 2 p[i] + p[i+1])². La matrice, à cinq diagonales
 * et constante, est factorisée une fois (LDLᵀ) ; résolue en implicite, elle reste stable quelle que soit la raideur.
 */
import type { Vector3 } from 'three';

export class BendingSolver {
  private diagonal: Float64Array;
  private lower1: Float64Array;
  private lower2: Float64Array;

  /** `stiffness[i]` : raideur au point i, déjà multipliée par le pas de temps au carré. */
  constructor(
    private last: number,
    private stiffness: Float64Array,
  ) {
    this.diagonal = new Float64Array(last + 1);
    this.lower1 = new Float64Array(last + 1);
    this.lower2 = new Float64Array(last + 1);
    this.factorize();
  }

  private factorize() {
    const { last, stiffness: k, diagonal: D, lower1: l1, lower2: l2 } = this;
    for (let i = 2; i <= last - 2; i++) {
      const a0 = 1 + k[i - 1] + 4 * k[i] + k[i + 1];
      const a1 = i > 2 ? -2 * (k[i - 1] + k[i]) : 0;
      const a2 = i > 3 ? k[i - 1] : 0;
      l2[i] = i > 3 ? a2 / D[i - 2] : 0;
      l1[i] = i > 2 ? (a1 - (i > 3 ? l2[i] * D[i - 2] * l1[i - 1] : 0)) / D[i - 1] : 0;
      D[i] = a0 - (i > 2 ? l1[i] ** 2 * D[i - 1] : 0) - (i > 3 ? l2[i] ** 2 * D[i - 2] : 0);
    }
  }

  /** Redresse la courbe. Les deux points de chaque bout, tenus par la couture, passent au second membre. */
  solve(points: Vector3[]) {
    const { last, stiffness: k, diagonal: D, lower1: l1, lower2: l2 } = this;
    for (const axis of ['x', 'y', 'z'] as const) {
      const value = (i: number) => points[i][axis];
      points[2][axis] += 2 * (k[1] + k[2]) * value(1) - k[1] * value(0);
      points[3][axis] -= k[2] * value(1);
      points[last - 2][axis] +=
        2 * (k[last - 1] + k[last - 2]) * value(last - 1) - k[last - 1] * value(last);
      points[last - 3][axis] -= k[last - 2] * value(last - 1);

      for (let i = 3; i <= last - 2; i++)
        points[i][axis] -= l1[i] * value(i - 1) + (i > 3 ? l2[i] * value(i - 2) : 0);
      for (let i = 2; i <= last - 2; i++) points[i][axis] /= D[i];
      for (let i = last - 3; i >= 2; i--)
        points[i][axis] -= l1[i + 1] * value(i + 1) + (i < last - 3 ? l2[i + 2] * value(i + 2) : 0);
    }
  }
}
