import { readFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { checkPictures } from "../src/content/pictures";
import { test } from "./test";

const drawing = readFileSync("public/poses/placeholder.svg", "utf8");
const NAMESPACE = 'xmlns="http://www.w3.org/2000/svg"';
const other = (attributes: string) => drawing.replace(NAMESPACE, attributes);
const DRAWINGS: [string, boolean, string][] = [
  ["the placeholder", true, drawing],
  ["spaces around the equals sign", true, other('xmlns = "http://www.w3.org/2000/svg"')],
  ["single quotes", true, other("xmlns='http://www.w3.org/2000/svg'")],
  ["a line break and a > before the namespace", true, other(`data-note="a > b"\n  ${NAMESPACE}`)],
  ["a declaration and a comment", true, `<?xml version="1.0"?>\n<!-- <svg> -->\n${drawing}`],
  ["no namespace", false, other("")],
  ["data-xmlns", false, other(`data-${NAMESPACE}`)],
  ["the namespace only in a comment", false, `<!-- <svg ${NAMESPACE}> -->${other("")}`],
  ["the namespace only in a value", false, other(`data-note='<svg ${NAMESPACE}>'`)],
  ["the namespace only on a child", false, other("").replace("<rect ", `<rect ${NAMESPACE} `)],
  ["another namespace", false, other('xmlns="http://www.w3.org/1999/xhtml"')],
  ["a prefix without a namespace", false, drawing.replace("<rect ", '<rect xlink:href="#a" ')],
  ["the same attribute twice", false, drawing.replace("<rect ", '<rect fill="#fff" ')],
  ["half of the file", false, drawing.slice(0, drawing.length / 2)],
  ["text", false, "not a picture"],
];

test("the build accepts a placeholder when the browser can draw it, and only then", async ({ page }) => {
  await page.goto("/health.json");
  for (const [name, works, svg] of DRAWINGS) {
    const drawn = await page.evaluate(async (svg) => {
      const image = new Image();
      image.src = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
      return image.decode().then(() => image.naturalWidth > 0, () => false);
    }, svg);
    const problems = await checkPictures([], () => ({ bytes: new TextEncoder().encode(svg), hash: svg }));
    expect.soft(drawn, `the browser, ${name}`).toBe(works);
    expect.soft(problems.length === 0, `the build, ${name}: ${problems}`).toBe(works);
  }
});
