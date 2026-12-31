/** The files that the scripts for the review and the check of the clips share. */
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const sha256 = (data) => createHash("sha256").update(data).digest("hex");

/** Reads a file by its public address: an approved one in public/, or else a draft in review/. */
export function reader(root) {
  const files = new Map();
  return (url) => {
    if (!files.has(url)) {
      const path = ["public", "review"].map((folder) => join(root, folder, url)).find(existsSync);
      const bytes = path && readFileSync(path);
      files.set(url, bytes && { path, bytes, hash: sha256(bytes) });
    }
    return files.get(url);
  };
}

/** The hash of some source files and of the vendored player. */
export function codeOf(root, files) {
  const player = "src/vendor/talktofit/player";
  const all = [...files, ...readdirSync(join(root, player)).filter((name) => name.endsWith(".ts")).sort().map((name) => `${player}/${name}`)];
  return sha256(all.map((file) => `${file} ${sha256(readFileSync(join(root, file)))}`).join("\n"));
}
