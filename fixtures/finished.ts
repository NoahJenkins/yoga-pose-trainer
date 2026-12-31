/**
 * Wanda's text with every pose finished. Tests that need certain poses use it, so that holding one back in
 * content/poses.md does not fail them. The text of a held-back pose must stay complete for this.
 */
export const finished = (markdown: string) => markdown.replace(/^- \*\*status\*\*: draft\n/gm, "");
