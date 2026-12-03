import {
  PUBLIC_OPERATION_NAMES,
  PUBLIC_OPERATIONS,
  type PublicOperationName,
} from "./contract";

/** The operation for a path below the API base, with its path parameters. */
export function matchPublicOperation(
  segments: readonly string[],
): { name: PublicOperationName; pathParams: Record<string, string> } | null {
  for (const name of PUBLIC_OPERATION_NAMES) {
    const template = PUBLIC_OPERATIONS[name].path.slice(1).split("/");
    if (template.length !== segments.length) continue;
    const pathParams: Record<string, string> = {};
    const matches = template.every((part, index) => {
      const value = segments[index]!;
      if (!part.startsWith("{")) return part === value;
      pathParams[part.slice(1, -1)] = value;
      return true;
    });
    if (matches) return { name, pathParams };
  }
  return null;
}
