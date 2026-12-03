import { describe, expect, it } from "vitest";

import { PUBLIC_OPERATION_NAMES, PUBLIC_OPERATIONS } from "./contract";
import { matchPublicOperation } from "./match";
import { apiCatalog, openApiDocument } from "./openapi";

describe("public API contract", () => {
  it("describes every operation and parameter", () => {
    const { paths } = openApiDocument();
    for (const name of PUBLIC_OPERATION_NAMES) {
      const { path, description } = PUBLIC_OPERATIONS[name];
      expect(description.length, name).toBeGreaterThan(80);
      const { get } = paths[path]!;
      expect(get.operationId).toBe(name);
      for (const parameter of get.parameters) {
        expect(parameter.description, `${name} ${parameter.name}`).toBeTruthy();
        expect(parameter.schema).not.toEqual({});
      }
      const inPath = get.parameters.filter((p) => p.in === "path");
      expect(inPath.every((p) => p.required)).toBe(true);
      expect(inPath).toHaveLength(path.includes("{") ? 1 : 0);
    }
  });

  it("does not require parameters that have a default", () => {
    const { get } = openApiDocument().paths["/events"]!;
    expect(get.parameters.filter((p) => p.required)).toEqual([]);
  });

  it("matches paths to operations", () => {
    expect(matchPublicOperation(["jobs"])?.name).toBe("search-jobs");
    expect(matchPublicOperation(["jobs", "x"])).toEqual({
      name: "get-job",
      pathParams: { slug: "x" },
    });
    expect(matchPublicOperation(["jobs", "x", "y"])).toBeNull();
  });

  it("points the API catalog at the description and the docs", () => {
    const [entry] = apiCatalog().linkset;
    expect(entry!["service-desc"][0]!.href).toBe(
      "https://www.aitcommunity.org/openapi.json",
    );
    expect(entry!["service-doc"][0]!.href).toContain("/developers");
  });
});
