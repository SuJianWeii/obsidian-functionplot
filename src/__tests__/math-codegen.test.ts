import { mkdtemp, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import webpack from "webpack";

const requireFromTest = createRequire(import.meta.url);
const config: webpack.Configuration = requireFromTest(
  "../../webpack.config.cjs"
);

function build(options: webpack.Configuration): Promise<webpack.Stats> {
  return new Promise((resolve, reject) => {
    webpack(options, (error, stats) => {
      if (error) reject(error);
      else if (stats.hasErrors())
        reject(new Error(stats.toString("errors-only")));
      else resolve(stats);
    });
  });
}

test("the bundled math compiler preserves string constants in arrays", async () => {
  const outputDir = await mkdtemp(join(tmpdir(), "functionplot-codegen-"));
  const filename = "math-codegen.cjs";
  try {
    await build({
      ...config,
      entry: requireFromTest.resolve("math-codegen"),
      output: { path: outputDir, filename, libraryTarget: "commonjs2" },
      mode: "none",
      target: "node",
    });

    const CodeGenerator = requireFromTest(join(outputDir, filename));
    const namespace = { factory: (value: unknown) => value };
    const expression = new CodeGenerator().parse('[1, "light blue"]');
    expect(expression.compile(namespace).eval()).toEqual([1, "light blue"]);
  } finally {
    await rm(outputDir, { recursive: true, force: true });
  }
});

test(
  "the production Obsidian bundle includes the math compiler patch",
  { timeout: 30_000 },
  async () => {
    const outputDir = await mkdtemp(join(tmpdir(), "functionplot-build-"));
    try {
      const stats = await build({
        ...config,
        output: { ...config.output, path: outputDir },
      });
      const patch = requireFromTest.resolve(
        "../../patches/math-codegen-constant-node.cjs"
      );
      const { chunks, chunkGraph } = stats.compilation;
      const emittedModules = [...chunks].flatMap((chunk) =>
        chunkGraph.getChunkModules(chunk)
      );
      const includesPatch = emittedModules.some((module) =>
        [...module.getSourceModules()].some(
          (source) => source.nameForCondition() === patch
        )
      );
      expect(
        includesPatch,
        "Missing math-codegen patch in the production bundle"
      ).toBe(true);
    } finally {
      await rm(outputDir, { recursive: true, force: true });
    }
  }
);
