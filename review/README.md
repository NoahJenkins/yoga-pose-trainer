# Drafts for Wanda's review

Clips and pictures that Wanda has not approved go here, never in `public/`: `review/data/clips/<name>.bin` and
`review/poses/<poseId>/<body>/<name>.webp`. Their records in `content/media.json` have the public address, such as
`/data/clips/<name>.bin`, and the status `draft` or `pending-review`. The normal build leaves them out.

- `npm run review` shows the site with the drafts, each with its review status.
- `npm run review:build` builds that site in `dist-review/`, for a private preview. Never deploy it as the site.
- `npm run review:render` draws review sheets in `review/renders/`: front, side, and three-quarter views of the entry,
  hold, and exit of every clip and body, and one sheet of consecutive frames of the loop. Add `-- --stills` to draw the
  poster, keyframes, and other pictures that the records name.

An approved clip needs its own pictures for people who prefer less motion: poster, thumbnail, and one still for each keyframe, or the
`stillUrl` of a modification or wrong form. The placeholder does not count.

To publish an approved clip, move its files to `public/` and set `animationStatus` to `approved`, with `reviewedBy` and
`contentHash` (SHA-256 of the file). Then run `npm run build`: it prints the `reviewHash` to set, and the `stillsReviewHash` of new pictures.
Every clip, body, and wrong form has its own approval. When its file, text, muscles, props, pictures, or equipment
change, the build fails until Wanda has reviewed the change and the record has the new hash. A change of the correct form also
ends the approval of its wrong forms and pictures.
