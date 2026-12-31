#!/usr/bin/env bash
# Proves that holding back poses with `status: draft` passes the checks that a release needs: it marks some poses in a
# copy of the project and runs the unit tests, the check of the clips, the build, and the browser tests of the published poses there.
#   scripts/check-draft.sh                   the poses that the tests open most
#   scripts/check-draft.sh tree-pose         only these poses
#   ALL=1 scripts/check-draft.sh             every browser test, not only those of the published poses
set -euo pipefail
cd "$(dirname "$0")/.."
[[ $# -gt 0 ]] || set -- tree-pose mountain-pose bridge-pose savasana
copy=$(mktemp -d)
trap 'rm -rf "$copy"' EXIT
git ls-files -zco --exclude-standard | while IFS= read -r -d '' file; do [[ ! -e $file ]] || printf '%s\0' "$file"; done |
  tar --null -T - -cf - | tar -xf - -C "$copy"
ln -s "$PWD/node_modules" "$copy/node_modules"
cd "$copy"
for id; do
  grep -q "^- \*\*id\*\*: \`$id\`\$" content/poses.md || { echo "There is no pose $id" >&2; exit 1; }
  sed -i.bak "s/^- \*\*id\*\*: \`$id\`\$/&\n- **status**: draft/" content/poses.md
  # Nothing of a held-back pose may ship, so its approved files wait in review/, as docs/ARCHITECTURE.md says.
  mkdir -p review/data/clips review/poses
  find public/data/clips \( -name "$id-*.bin" -o -name "${id}__*.bin" \) -exec mv {} review/data/clips/ \;
  [[ ! -d public/poses/$id ]] || mv "public/poses/$id" review/poses/
done
npm test
npm run check:clips  # measures only what the check before it has not
npm run build
if [[ ${ALL:-} ]]; then npm run test:e2e -- --project=desktop
else npm run test:e2e -- --project=desktop -g "what is published"; fi
