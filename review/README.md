# Drafts for Wanda's review

Clips and pictures that Wanda has not approved go here, never in `public/`: `review/data/clips/<name>.bin` and
`review/poses/<poseId>/<body>/<name>.webp`. Their records in `content/media.json` have the public address, such as
`/data/clips/<name>.bin`, and the status `draft` or `pending-review`. The normal build leaves them out.

- `npm run review` shows the site with the drafts, each with its review status.
- `npm run review:build` builds that site in `dist-review/`, for a private preview. Never deploy it as the site.
- `npm run review:render` draws review sheets in `review/renders/`: front, side, and three-quarter views of the entry,
  hold, and exit of every clip and body, and one sheet of consecutive frames of the loop. Add `-- --stills` to draw the
  poster, keyframes, and other pictures that the records name.

To publish an approved clip, move its files to `public/` and set `animationStatus` to `approved`, with `reviewedBy` and
`contentHash` (SHA-256 of the file). Every clip, body, and wrong form has its own approval. A changed file needs a new one.
