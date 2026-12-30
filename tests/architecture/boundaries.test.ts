import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

import ts from "typescript";
import { describe, expect, it } from "vitest";

const SRC_ROOT = path.resolve(process.cwd(), "src");

interface ParsedImport {
  specifier: string;
  isTypeOnly: boolean;
  resolvedRelPath: string | null;
}

function collectTsFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      results.push(...collectTsFiles(full));
    } else if (entry.endsWith(".ts") && !entry.endsWith(".d.ts")) {
      results.push(full);
    }
  }
  return results.sort();
}

function toPosixRel(absPath: string): string {
  return path.relative(SRC_ROOT, absPath).split(path.sep).join("/");
}

function resolveLocalSpecifier(fromFile: string, specifier: string): string | null {
  if (!specifier.startsWith(".")) return null;
  const baseDir = path.dirname(fromFile);
  const rawTarget = path.resolve(baseDir, specifier);
  const withoutJs = rawTarget.replace(/\.js$/, "");

  const candidates = [`${withoutJs}.ts`, path.join(withoutJs, "index.ts"), rawTarget];
  for (const candidate of candidates) {
    if (existsSync(candidate) && statSync(candidate).isFile()) {
      return toPosixRel(candidate);
    }
  }
  return null;
}

function isImportClauseTypeOnly(clause: ts.ImportClause | undefined): boolean {
  if (!clause) return false;
  if (clause.isTypeOnly) return true;
  if (clause.name) return false;
  const bindings = clause.namedBindings;
  if (!bindings || !ts.isNamedImports(bindings)) return false;
  return bindings.elements.length > 0 && bindings.elements.every((el) => el.isTypeOnly);
}

function isExportClauseTypeOnly(node: ts.ExportDeclaration): boolean {
  if (node.isTypeOnly) return true;
  const clause = node.exportClause;
  if (!clause || !ts.isNamedExports(clause)) return false;
  return clause.elements.length > 0 && clause.elements.every((el) => el.isTypeOnly);
}

function parseFileImports(filePath: string): ParsedImport[] {
  const sourceText = readFileSync(filePath, "utf8");
  const sourceFile = ts.createSourceFile(filePath, sourceText, ts.ScriptTarget.Latest, false);
  const imports: ParsedImport[] = [];

  const record = (specifier: string, isTypeOnly: boolean): void => {
    imports.push({
      specifier,
      isTypeOnly,
      resolvedRelPath: resolveLocalSpecifier(filePath, specifier),
    });
  };

  const visit = (node: ts.Node): void => {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      record(node.moduleSpecifier.text, isImportClauseTypeOnly(node.importClause));
      return;
    }
    if (
      ts.isExportDeclaration(node) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      record(node.moduleSpecifier.text, isExportClauseTypeOnly(node));
      return;
    }
    if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments.length === 1 &&
      ts.isStringLiteral(node.arguments[0]!)
    ) {
      record(node.arguments[0]!.text, false);
    }
    ts.forEachChild(node, visit);
  };

  visit(sourceFile);
  return imports;
}

function buildImportGraph(): Map<string, ParsedImport[]> {
  const graph = new Map<string, ParsedImport[]>();
  for (const file of collectTsFiles(SRC_ROOT)) {
    graph.set(toPosixRel(file), parseFileImports(file));
  }
  return graph;
}

describe("Architecture boundaries", () => {
  const graph = buildImportGraph();

  it("keeps src/domain/ pure (no infra, features, presentation, data, or framework deps)", () => {
    const forbiddenExternal = new Set(["grammy", "express", "@prisma/client"]);
    const forbiddenPrefixes = [
      "infrastructure/",
      "features/",
      "presentation/",
      "data/",
      "../generated/prisma",
    ];
    const violations: string[] = [];

    for (const [file, imports] of graph) {
      if (!file.startsWith("domain/")) continue;
      for (const imp of imports) {
        if (
          forbiddenExternal.has(imp.specifier) ||
          imp.specifier.startsWith("@grammyjs/") ||
          imp.specifier.startsWith("node:")
        ) {
          violations.push(`${file} -> ${imp.specifier}`);
          continue;
        }
        if (
          imp.resolvedRelPath &&
          forbiddenPrefixes.some((prefix) => imp.resolvedRelPath!.startsWith(prefix))
        ) {
          violations.push(`${file} -> ${imp.resolvedRelPath}`);
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it("prevents src/infrastructure/ from importing src/features/ or src/presentation/", () => {
    const violations: string[] = [];

    for (const [file, imports] of graph) {
      if (!file.startsWith("infrastructure/")) continue;
      for (const imp of imports) {
        if (
          imp.resolvedRelPath &&
          (imp.resolvedRelPath.startsWith("features/") ||
            imp.resolvedRelPath.startsWith("presentation/"))
        ) {
          violations.push(`${file} -> ${imp.resolvedRelPath}`);
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it("prevents src/features/ from importing Postgres, datasource impls, or presentation/services/", () => {
    const violations: string[] = [];

    for (const [file, imports] of graph) {
      if (!file.startsWith("features/")) continue;
      for (const imp of imports) {
        const target = imp.resolvedRelPath;
        if (!target) continue;
        if (
          target.startsWith("data/postgres/") ||
          target.startsWith("infrastructure/datasource/") ||
          target.startsWith("presentation/services/")
        ) {
          violations.push(`${file} -> ${target}`);
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it("keeps src/shared/ independent of features/, infrastructure/, presentation/, and data/", () => {
    const forbiddenPrefixes = ["infrastructure/", "features/", "presentation/", "data/"];
    const violations: string[] = [];

    for (const [file, imports] of graph) {
      if (!file.startsWith("shared/")) continue;
      for (const imp of imports) {
        if (
          imp.resolvedRelPath &&
          forbiddenPrefixes.some((prefix) => imp.resolvedRelPath!.startsWith(prefix))
        ) {
          violations.push(`${file} -> ${imp.resolvedRelPath}`);
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it("keeps the Mini App browser client free of Node/server dependencies", () => {
    const forbiddenExternal = new Set(["grammy", "express", "@prisma/client", "pokenode-ts"]);
    const violations: string[] = [];

    for (const [file, imports] of graph) {
      if (!file.startsWith("presentation/web/client/")) continue;
      for (const imp of imports) {
        if (
          imp.specifier.startsWith("node:") ||
          imp.specifier.startsWith("@grammyjs/") ||
          forbiddenExternal.has(imp.specifier)
        ) {
          violations.push(`${file} -> ${imp.specifier}`);
          continue;
        }
        const target = imp.resolvedRelPath;
        if (!target) continue;
        // Browser client may import its own client modules, pure domain logic
        // (guaranteed framework-free by the domain purity rule above), or
        // type-only wire contracts from web/features.
        const isClientLocal = target.startsWith("presentation/web/client/");
        const isPureDomain = target.startsWith("domain/");
        const isAllowedTypeOnly =
          imp.isTypeOnly &&
          (target === "presentation/web/serialize.ts" || target.startsWith("features/"));
        if (!isClientLocal && !isPureDomain && !isAllowedTypeOnly) {
          violations.push(`${file} -> ${target}`);
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it("has zero circular value imports across src/", () => {
    const WHITE = 0;
    const GRAY = 1;
    const BLACK = 2;

    const color = new Map<string, number>();
    const stack: string[] = [];
    const cycles: string[] = [];

    const dfs = (node: string): void => {
      color.set(node, GRAY);
      stack.push(node);

      for (const imp of graph.get(node) ?? []) {
        if (imp.isTypeOnly || !imp.resolvedRelPath || !graph.has(imp.resolvedRelPath)) continue;
        const next = imp.resolvedRelPath;
        const state = color.get(next) ?? WHITE;
        if (state === GRAY) {
          const cycleStart = stack.indexOf(next);
          cycles.push([...stack.slice(cycleStart), next].join(" -> "));
        } else if (state === WHITE) {
          dfs(next);
        }
      }

      stack.pop();
      color.set(node, BLACK);
    };

    for (const file of graph.keys()) {
      if ((color.get(file) ?? WHITE) === WHITE) {
        dfs(file);
      }
    }

    expect(cycles).toEqual([]);
  });
});
