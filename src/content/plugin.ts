import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "vite";
import { buildContent, checkAssets } from "./source.ts";

function hashFiles(publicDir: string): Map<string, string> {
  const files = new Map<string, string>();
  for (const folder of ["poses", "data/clips"]) {
    if (!existsSync(join(publicDir, folder))) continue;
    for (const entry of readdirSync(join(publicDir, folder), { recursive: true, withFileTypes: true })) {
      if (!entry.isFile()) continue;
      const path = join(entry.parentPath, entry.name);
      files.set(
        path.slice(publicDir.length).replaceAll("\\", "/"),
        createHash("sha256").update(readFileSync(path)).digest("hex"),
      );
    }
  }
  return files;
}

/** Builds /content/poses.json and /content/safety.json from content/. Invalid content fails the build. */
export function contentPlugin(): Plugin {
  let root = "";
  let publicDir = "";
  const build = (): Record<string, string> => {
    const read = (name: string) => readFileSync(join(root, "content", name), "utf8");
    const { poses, safety } = buildContent(read("poses.md"), JSON.parse(read("media.json")));
    checkAssets(poses, hashFiles(publicDir));
    return { "content/poses.json": JSON.stringify(poses), "content/safety.json": JSON.stringify(safety) };
  };
  return {
    name: "yoga-content",
    configResolved(config) {
      ({ root, publicDir } = config);
    },
    generateBundle() {
      for (const [fileName, source] of Object.entries(build())) this.emitFile({ type: "asset", fileName, source });
    },
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const path = request.url?.split("?")[0]?.slice(1) ?? "";
        if (path !== "content/poses.json" && path !== "content/safety.json") return next();
        try {
          const json = build()[path];
          response.setHeader("Content-Type", "application/json");
          response.end(json);
        } catch (error) {
          next(error);
        }
      });
    },
  };
}
