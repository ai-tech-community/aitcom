declare module "edmonds-blossom-fixed" {
  /** Returns the partner vertex for each vertex, or -1 for an unmatched vertex. */
  export default function blossom(
    edges: Array<[number, number, number]>,
    maxCardinality: boolean,
    maxPairs?: number,
  ): number[];
}
