import { afterEach, describe, expect, it, vi } from "vitest";
import mediaJson from "../../content/media.json";
import markdown from "../../content/poses.md?raw";
import { CAUTION_FLAGS, MUSCLE_GROUPS, PLACEHOLDER_STILL, findExcluded, poseSchema, publishedPosesSchema } from "./schema";
import { buildContent, checkAssets, type MediaFile } from "./source";

const media = mediaJson as MediaFile;
const { poses, safety } = buildContent(markdown, media);

const pose = (id: string, from = poses) => from.find((pose) => pose.id === id)!;

/** Wanda's file with one change, limited to one pose when `id` is given. */
function edited(find: string, replacement: string, id?: string): string {
  const from = id ? markdown.indexOf(`- **id**: \`${id}\``) : 0;
  const at = markdown.indexOf(find, from);
  if (from < 0 || at < 0) throw new Error(`The test text is not in poses.md: ${find}`);
  return markdown.slice(0, at) + replacement + markdown.slice(at + find.length);
}
const build = (text: string, file: unknown = media) => () => buildContent(text, file);

/** Marks a pose as unfinished. */
const draft = (id: string) => edited(`- **id**: \`${id}\``, `- **id**: \`${id}\`\n- **status**: draft`);

describe("seed poses", () => {
  it("has all 36 finished poses, in Wanda's order, with unique ids", () => {
    const ids = [...markdown.matchAll(/^- \*\*id\*\*: `(.+)`$/gm)].map((match) => match[1]);
    expect(ids).toHaveLength(36);
    expect(poses.map(({ id }) => id)).toEqual(ids);
    expect(new Set(ids).size).toBe(36);
    expect(poses.map(({ order }) => order)).toEqual(ids.map((_, i) => i + 1));
  });

  it("never names a pose in its alt text, which the front of a flash card uses", () => {
    const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
    for (const { altText, name, sanskritName, sanskritSimple } of poses) {
      for (const word of [name, sanskritName, sanskritSimple]) expect(plain(altText)).not.toContain(plain(word));
    }
  });

  it("preserves every line of every pose word for word", () => {
    const blocks = markdown.slice(markdown.indexOf("### Mountain Pose"), markdown.indexOf("## 4. ")).split(/^### /m).slice(1);
    blocks.forEach((block, i) => {
      const stored = poses[i]!;
      const lines: string[] = [];
      const add = (key: string, value: string) => lines.push(`- **${key}**:${value && ` ${value}`}`);
      const list = (key: string, items: string[]) => {
        add(key, "");
        lines.push(...items.map((item) => `  - ${item}`));
      };
      const ids = (items: string[]) => items.map((id) => `\`${id}\``).join(", ") || "none";
      const muscles = (items: { name: string }[], none: string) => items.map(({ name }) => name).join(", ") || none;

      add("id", `\`${stored.id}\``);
      add("english_name", stored.name);
      add("sanskrit_name", stored.sanskritName);
      add("sanskrit_ascii", stored.sanskritSimple);
      add("category", stored.categories.join(", "));
      add("difficulty", String(stored.difficulty));
      list("cues", stored.cues);
      list("common_mistakes", stored.commonMistakes);
      list("modifications", stored.modifications.map(({ text }) => text));
      list("contraindications", stored.cautions);
      add("easier", ids(stored.easier));
      add("harder", ids(stored.harder));
      add("keyframes", "");
      stored.steps.forEach((step, n) => lines.push(`  ${n + 1}. ${stored.media.keyframes[n]!.durationSec} s — ${step}`));
      add("caution_flags", ids(stored.cautionFlags));
      add("muscles_working", muscles(stored.targetMuscles.working, "none (rest)"));
      add("muscles_stretched", muscles(stored.targetMuscles.stretched, "none"));
      if (stored.mistakeVariants.length) add("wrong_form_variants", "");
      else add("wrong_form_variants", "none (no mistake is suitable for animation; keep all as text)");
      for (const variant of stored.mistakeVariants) {
        lines.push(`  - label: ${variant.label}`);
        lines.push(`    source_mistake: ${stored.commonMistakes[variant.mistakeIndex]}`);
        lines.push(`    animation: ${variant.animation}`, `    correction: ${variant.correction}`);
      }
      if (stored.textOnlyMistakes.length) list("text_only_mistakes", stored.textOnlyMistakes);
      else add("text_only_mistakes", "none");
      add("summary", stored.summary);
      list("benefits", stored.benefits);
      add("flashcard_key_info", "");
      lines.push(`  - front: ${stored.flashcardKeyInfo.front}`, "  - back:");
      lines.push(...stored.flashcardKeyInfo.back.map((line) => `    - ${line}`));
      add("alt_text", stored.altText);

      const source = block.split("\n").slice(1).filter((line) => line.trim());
      const comparable = source.map((line) => line.replace(/^(- \*\*muscles_stretched\*\*: none).*/, "$1"));
      expect(lines).toEqual(comparable);
    });
  });

  it("resolves every related pose", () => {
    const ids = poses.map(({ id }) => id);
    for (const { easier, harder, relatedPoseIds } of poses) {
      expect(easier.length && harder.length).toBeGreaterThan(0);
      expect(new Set(relatedPoseIds)).toEqual(new Set([...easier, ...harder]));
      expect(ids).toEqual(expect.arrayContaining(relatedPoseIds));
    }
  });

  it("times keyframes from the start of their clip", () => {
    const summary = (id: string) => pose(id).media.keyframes.map(({ label, clip, time }) => [label, clip, time]);
    expect(summary("childs-pose")).toEqual([
      ["Start", "enter", 0], ["Entry", "enter", 2], ["Entry", "enter", 5], ["Pose", "hold", 0], ["Exit", "exit", 0],
    ]);
    expect(summary("cat-cow")).toEqual([
      ["Start", "enter", 0], ["Cow", "hold", 0], ["Cat", "hold", 4], ["Neutral", "hold", 8],
    ]);
    expect(poses.filter(({ media }) => media.playback === "alternate").map(({ id }) => id)).toEqual(["cat-cow"]);
  });
});

describe("muscles", () => {
  it("keeps working and stretched muscles apart, with share 1", () => {
    expect(pose("cat-cow").targetMuscles).toEqual({
      working: ["Core", "Lower Back", "Front Delts", "Upper Back"].map((name) => ({ name, share: 1 })),
      stretched: ["Lower Back", "Core", "Hip Flexors"].map((name) => ({ name, share: 1 })),
    });
    expect(MUSCLE_GROUPS).toHaveLength(22);
  });

  it("stores rest and no primary stretch as empty lists", () => {
    expect(pose("childs-pose").targetMuscles.working).toEqual([]);
    expect(pose("savasana").targetMuscles).toEqual({ working: [], stretched: [] });
    expect(pose("mountain-pose").targetMuscles.stretched).toEqual([]);
    expect(pose("mountain-pose").targetMuscles.working).toHaveLength(3);
  });

  it("rejects unknown muscles, unknown none values, and invalid shares", () => {
    expect(build(edited("Core, Quads, Calves", "Core, Kneecaps"))).toThrow(/Mountain Pose.*[\s\S]*targetMuscles/);
    expect(build(edited("none (rest)", "none (yet)", "childs-pose"))).toThrow(/targetMuscles/);
    for (const share of [0, -1, 1.1, Number.NaN]) {
      const invalid = structuredClone(pose("mountain-pose"));
      invalid.targetMuscles.working[0]!.share = share;
      expect(poseSchema.safeParse(invalid).success).toBe(false);
    }
  });
});

describe("mistake variants", () => {
  it("has Wanda's 56 variants with unique ids, a region, and a review of each body", () => {
    const variants = poses.flatMap(({ mistakeVariants }) => mistakeVariants);
    expect(variants).toHaveLength(56);
    expect(new Set(variants.map(({ id }) => id)).size).toBe(56);
    expect(pose("cat-cow").mistakeVariants[1]).toEqual({
      id: "cat-cow__sagging-between-shoulders",
      mistakeIndex: 2,
      label: "Sagging between shoulders",
      animation:
        "Show in neutral tabletop or Cow: lower the chest about 2–3 cm between the shoulder blades while keeping elbows soft and hands and knees planted.",
      correction: "Press gently through your palms to support your chest with soft elbows.",
      region: "shoulders",
      male: { animationStatus: "none" },
      female: { animationStatus: "none" },
    });
  });

  it("allows a pose without variants", () => {
    expect(pose("childs-pose").mistakeVariants).toEqual([]);
    expect(pose("childs-pose").textOnlyMistakes).toEqual(pose("childs-pose").commonMistakes);
  });

  it("rejects invalid variants", () => {
    const check = (change: (invalid: (typeof poses)[number]) => void) => {
      const invalid = structuredClone(pose("mountain-pose"));
      change(invalid);
      return JSON.stringify(poseSchema.safeParse(invalid).error?.issues);
    };
    expect(check(() => {})).toBeUndefined();
    expect(
      check(({ mistakeVariants }) => {
        for (const n of [3, 4]) mistakeVariants.push({ ...mistakeVariants[0]!, id: `mountain-pose__extra-${n}` });
      }),
    ).toContain("too_big");
    expect(check(({ mistakeVariants }) => (mistakeVariants[0]!.mistakeIndex = 3))).toContain("does not point");
    expect(check(({ mistakeVariants }) => (mistakeVariants[0]!.mistakeIndex = -1))).toContain("too_small");
    expect(check(({ mistakeVariants }) => (mistakeVariants[1]!.id = mistakeVariants[0]!.id))).toContain("same id");
    expect(check((invalid) => (invalid.textOnlyMistakes = ["Something else."]))).toContain("not a common mistake");
  });

  it("rejects a source_mistake that is not a common mistake, and a variant without a region", () => {
    const wrong = edited("source_mistake: Shrugging the shoulders.", "source_mistake: Slouching.");
    expect(build(wrong)).toThrow(/source_mistake of "Shoulders raised"/);
    expect(build(edited("label: Shoulders raised", "label: Shoulders up"))).toThrow(/mountain-pose__shoulders-up/);
    const unknown = { ...media, mistakeVariants: { ...media.mistakeVariants, "tree-pose__typo": { region: "back" } } };
    expect(build(markdown, unknown)).toThrow(/no mistake variant tree-pose__typo/);
  });
});

describe("media", () => {
  const hash = "a".repeat(64);
  const clips = {
    enter: { startFrame: 0, endFrame: 90 },
    hold: { startFrame: 90, endFrame: 270 },
    exit: { startFrame: 270, endFrame: 330 },
  };
  const stills = { posterUrl: PLACEHOLDER_STILL, thumbnailUrl: PLACEHOLDER_STILL };
  const record = (name: string, animationStatus = "approved") => ({
    animationStatus,
    animationUrl: `/data/clips/${name}.bin`,
    reviewedBy: "Wanda",
    contentHash: hash,
    clips,
  });
  /** A wrong form has no frame ranges of its own. */
  const variantRecord = (name: string, change: object = {}) => {
    const { animationStatus, animationUrl, reviewedBy, contentHash } = record(name);
    return { animationStatus, animationUrl, reviewedBy, contentHash, ...change };
  };
  const withTree = (body: object, variant: object = {}) => ({
    mistakeVariants: {
      ...media.mistakeVariants,
      "tree-pose__hip-pushed-sideways": { region: "hips", ...variant },
    },
    poses: { "tree-pose": body },
  });
  const tree = (...args: Parameters<typeof withTree>) => pose("tree-pose", buildContent(markdown, withTree(...args)).poses);

  it("starts every pose with no clip and a still picture for both bodies", () => {
    for (const { altText, media } of poses) {
      expect(media).toMatchObject({ animationStatus: "none", altText, ...stills });
      expect(media.female).toEqual({ animationStatus: "none", ...stills });
    }
  });

  it("records each body, and default, mirrored, modified, and wrong-form clips, separately", () => {
    const built = tree(
      {
        male: {
          ...record("tree-pose-male"),
          ...stills,
          mirrored: record("tree-pose__left-male", "pending-review"),
          modifications: [{ modificationIndex: 0, ...record("tree-pose__modified-male") }],
        },
        female: { ...record("tree-pose-female", "draft"), ...stills },
      },
      { male: variantRecord("tree-pose__hip-male"), female: { animationStatus: "pending-review" } },
    );
    expect(built.media).toMatchObject(record("tree-pose-male"));
    expect(built.media.modifications).toEqual([{ modificationIndex: 0, ...record("tree-pose__modified-male") }]);
    expect(built.mistakeVariants[0]!.male).toMatchObject({ animationStatus: "approved", reviewedBy: "Wanda" });
    // Clips that are not approved leave only their status.
    expect(built.media.mirrored).toEqual({ animationStatus: "pending-review" });
    expect(built.media.female).toEqual({ animationStatus: "draft", ...stills });
    expect(built.mistakeVariants[0]!.female).toEqual({ animationStatus: "pending-review" });
  });

  it("rejects an approval without its file, frames, hash, or reviewer", () => {
    for (const field of ["animationUrl", "clips", "contentHash", "reviewedBy"]) {
      const incomplete = { ...record("tree-pose-male"), [field]: undefined };
      const message = new RegExp(`an approved clip needs ${field}`);
      expect(() => tree({ male: { ...incomplete, ...stills } })).toThrow(message);
      expect(() => tree({ male: { ...record("tree-pose-male"), ...stills, mirrored: incomplete } })).toThrow(message);
      const modifications = [{ modificationIndex: 0, ...incomplete }];
      expect(() => tree({ male: { ...record("tree-pose-male"), ...stills, modifications } })).toThrow(message);
      if (field === "clips") continue;
      expect(() => tree({}, { male: variantRecord("tree-pose__hip-male", { [field]: undefined }) })).toThrow(message);
    }
  });

  it("rejects an unapproved clip in published content", () => {
    const leaked = structuredClone(poses);
    leaked[0]!.media.animationStatus = "draft";
    leaked[0]!.media.animationUrl = "/data/clips/mountain-pose-male.bin";
    expect(JSON.stringify(publishedPosesSchema.safeParse(leaked).error?.issues)).toContain("must not be published");
  });

  it("rejects unknown statuses, wrong files, disordered frames, and bad modification references", () => {
    const male = (change: object) => () => tree({ male: { ...record("tree-pose-male"), ...stills, ...change } });
    expect(male({})).not.toThrow();
    expect(male({ animationStatus: "ready" })).toThrow(/animationStatus/);
    expect(male({ animationUrl: "/data/clips/tree-pose-female.bin" })).toThrow(/not a clip of the male body/);
    expect(male({ animationUrl: "/data/clips/cat-cow-male.bin" })).toThrow(/clip of another pose/);
    expect(male({ clips: { enter: clips.hold, hold: clips.enter } })).toThrow(/order enter, hold, exit/);
    expect(male({ clips: { enter: { startFrame: 5, endFrame: 1 }, hold: clips.hold } })).toThrow(/startFrame/);
    expect(male({ modifications: [{ modificationIndex: 2, animationStatus: "none" }] })).toThrow(/to a modification/);
    expect(male({ posterUrl: "/poses/tree-pose/male/poster.webp" })).toThrow(/pictures of a pose need a reviewer/);
    expect(build(markdown, { ...media, poses: { "tree-poze": {} } })).toThrow(/no pose tree-poze/);
  });

  it("accepts only the reviewed clip files in public/", () => {
    const url = "/data/clips/tree-pose-male.bin";
    const built = [tree({ male: { ...record("tree-pose-male"), ...stills } })];
    const files = (entries: [string, string][]) => new Map([[PLACEHOLDER_STILL, "b"], ...entries] as [string, string][]);
    expect(() => checkAssets(built, files([[url, hash]]))).not.toThrow();
    expect(() => checkAssets(built, files([]))).toThrow(/tree-pose-male.bin is missing/);
    expect(() => checkAssets(built, files([[url, "c"]]))).toThrow(/changed after its review/);
    expect(() => checkAssets(built, files([[url, hash], ["/data/clips/draft-male.bin", "d"]]))).toThrow(/not an approved/);
    expect(() => checkAssets(built, new Map([[url, hash]]))).toThrow(/placeholder.svg is missing/);
    // Such as the still of a wrong form that is not approved.
    const leftover = files([[url, hash], ["/poses/tree-pose/male/hip-pushed-sideways.webp", "e"]]);
    expect(() => checkAssets(built, leftover)).toThrow(/hip-pushed-sideways.webp is not/);
  });
});

describe("invalid poses", () => {
  it.each([
    ["a missing field", edited("- **summary**: An upright", "- **note**: An upright"), /unknown field note/],
    ["an unknown category", edited("- **category**: standing", "- **category**: inversion"), /categories/],
    ["an unknown difficulty", edited("- **difficulty**: 1", "- **difficulty**: 4"), /difficulty/],
    ["an unknown caution flag", edited("`knee-load`, `pregnancy-modify`", "`knees`", "childs-pose"), /cautionFlags/],
    ["a repeated id", edited("- **id**: `tabletop`", "- **id**: `cat-cow`"), /two poses have the id cat-cow/],
    ["an unreadable line", edited("  - Locking the knees.", "* Locking the knees."), /cannot read the line/],
    ["a lost pose", edited("Pose count: 36", "Pose count: 37"), /found 36 poses/],
    ["an unknown status", draft("cat-cow").replace("status**: draft", "status**: maybe"), /can only be draft/],
    ["a card without a caution", edited("Caution: Use a wall", "Cue: Use a wall"), /exactly one caution/],
    ["a twist without a pregnancy flag", edited("`twist`, `supine-pregnancy`", "`twist`", "supine-twist"), /pregnancy flag/],
  ])("rejects %s", (_, text, message) => {
    expect(build(text)).toThrow(message);
  });

  it("rejects a link to a pose that is not in Wanda's file", () => {
    expect(build(edited("- **harder**: `warrior-ii`", "- **harder**: `warrior-iii`"))).toThrow(/no pose warrior-iii/);
  });
});

describe("unfinished poses", () => {
  it("leaves out a draft pose and the links to it", () => {
    const built = buildContent(draft("tree-pose"), media);
    expect(built.poses).toHaveLength(35);
    expect(pose("tree-pose", built.poses)).toBeUndefined();
    expect(pose("mountain-pose", built.poses).harder).toEqual(["warrior-ii", "chair-pose"]);
    expect(JSON.stringify(built)).not.toContain("`tree-pose`");
    expect(built.safety.starterDeck).not.toContain("tree-pose");
    expect(built.safety.flows.allowedPoseIds).not.toContain("tree-pose");
    expect(built.safety.flows.allowedTransitions["mountain-pose"]).not.toContain("tree-pose");
  });

  it("accepts a draft that has only an id", () => {
    const start = markdown.indexOf("- **id**: `tree-pose`");
    const end = markdown.indexOf("### Tabletop Pose");
    const stub = `${markdown.slice(0, start)}- **id**: \`tree-pose\`\n- **status**: draft\n\n${markdown.slice(end)}`;
    expect(buildContent(stub, media).poses).toHaveLength(35);
  });
});

describe("excluded content", () => {
  it.each(["headstand", "shoulderstand", "plow-pose", "handstand", "forearm-stand", "full-wheel", "wheel-pose"])(
    "rejects %s as a pose, an easier or harder link, and a modification",
    (id) => {
      expect(build(edited("- **id**: `cat-cow`", `- **id**: \`${id}\``))).toThrow(/is an excluded pose/);
      for (const field of ["easier", "harder"]) {
        expect(build(edited(`- **${field}**: \``, `- **${field}**: \`${id}\`, \``, "childs-pose"))).toThrow(/teaches excluded content/);
      }
      const modified = edited("  - Rest one hand on a stable chair", `  - Try ${id.replaceAll("-", " ")} or rest on a chair`);
      expect(build(modified)).toThrow(/teaches excluded content/);
    },
  );

  it("knows the Sanskrit names, but not lookalikes", () => {
    for (const name of [
      "Śīrṣāsana", "Sālamba Sarvāṅgāsana", "Halāsana", "Adho Mukha Vṛkṣāsana", "Pincha Mayurasana", "Ūrdhva Dhanurāsana",
    ]) {
      expect(findExcluded(name), name).toBeDefined();
    }
    for (const name of [
      "Vṛkṣāsana", "Adho Mukha Śvānāsana", "Cakravākāsana", "Jānu Śīrṣāsana", "Setu Bandha Sarvāṅgāsana",
    ]) {
      expect(findExcluded(name), name).toBeUndefined();
    }
  });

  it.each(["Practice kumbhaka.", "Hold your breath.", "Kapalabhati", "Bhastrika", "Jump back.", "Try hot yoga.", "A deep twist."])(
    "rejects the practice in %j",
    (cue) => {
      expect(build(edited("Keep your chin level and look straight ahead.", cue))).toThrow(/teaches excluded content/);
    },
  );

  it("allows advice against an excluded practice", () => {
    expect(findExcluded("Step back; do not jump.")).toBeUndefined();
    expect(findExcluded("Do not lift high or hold your breath.")).toBeUndefined();
    expect(findExcluded("Don't stop; jump.")).toBeDefined();
  });

  it("keeps Legs Up the Wall and Garland Pose in the library, but out of flows", () => {
    const unavailable = poses.filter(({ availableInFlows }) => !availableInFlows).map(({ id }) => id);
    expect(unavailable).toEqual(["legs-up-the-wall", "garland-pose"]);
    expect(safety.flows.excludedPoseIds).toEqual(unavailable);
    const allowed = edited("`reclined-figure-four`.", "`reclined-figure-four`, `garland-pose`.");
    expect(build(allowed)).toThrow(/garland-pose must not be used in generated flows/);
    expect(poseSchema.safeParse({ ...pose("garland-pose"), availableInFlows: true }).success).toBe(false);
  });
});

describe("safety content", () => {
  it("has Wanda's disclaimer, rules, and badge texts word for word", () => {
    expect(safety.disclaimer).toHaveLength(3);
    for (const paragraph of safety.disclaimer) expect(markdown).toContain(`> ${paragraph}\n`);
    expect(safety.rules).toHaveLength(11);
    for (const { title, text } of safety.rules) expect(markdown).toContain(`- **${title}:** ${text}\n`);
    expect(Object.keys(safety.cautionFlags)).toEqual([...CAUTION_FLAGS]);
    for (const [flag, badge] of Object.entries(safety.cautionFlags)) expect(markdown).toContain(`| ${flag} | ${badge} |`);
  });

  it("lists every pose that Wanda's rule excludes", () => {
    const rule = safety.rules.find(({ title }) => title === "Excluded poses")!.text;
    expect(safety.excludedPoses).toHaveLength(6);
    for (const name of safety.excludedPoses) expect(rule).toContain(name);
  });

  it("has the starter deck and flow rules", () => {
    expect(safety.starterDeck).toEqual([
      "mountain-pose", "tabletop", "cat-cow", "tree-pose", "warrior-ii", "easy-pose", "bound-angle", "knees-to-chest",
      "supine-twist", "savasana",
    ]);
    expect(safety.flows.allowedPoseIds).toHaveLength(34);
    expect(safety.flows.sequencingRules).toHaveLength(10);
    for (const { title, text } of safety.flows.sequencingRules) expect(markdown).toContain(`**${title}.** ${text}\n`);
  });

  it("keeps transitions directional and allows Wanda's example sequence", () => {
    const { allowedTransitions } = safety.flows;
    expect(Object.keys(allowedTransitions)).toHaveLength(34);
    expect(allowedTransitions["cobra-pose"]).toEqual(["childs-pose"]);
    expect(allowedTransitions["childs-pose"]).not.toContain("cobra-pose");
    expect(allowedTransitions.savasana).toEqual([]);
    const example = markdown.split("### Example sequence")[1]!.split("## 6.")[0]!;
    const ids = [...example.matchAll(/`(.+?)`/g)].map((match) => match[1]!);
    expect(ids.length).toBeGreaterThan(20);
    ids.slice(1).forEach((id, i) => expect(allowedTransitions[ids[i]!]).toContain(id));
  });

  it.each([
    ["an unknown caution flag", edited("| knee-load |", "| knees |"), /cautionFlags/],
    ["an unknown starter pose", edited("1. `mountain-pose`", "1. `mountain`"), /no pose mountain/],
    ["a transition outside the allowlist", edited("| `childs-pose` | `tabletop` |", "| `childs-pose` | `garland-pose` |"), /not in the flow allowlist/],
    ["a missing transition row", edited("| `childs-pose` | `tabletop` |\n", ""), /no entry for childs-pose/],
    ["a pose without a flow decision", edited("Exclude from auto-generated flows: `legs-up-the-wall`", "Exclude from auto-generated flows: legs"), /if flows may use legs-up-the-wall/],
  ])("rejects %s", (_, text, message) => {
    expect(build(text)).toThrow(message);
  });
});

describe("loader", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });
  const load = async (...responses: Response[]) => {
    const fetch = vi.fn();
    for (const response of responses) fetch.mockResolvedValueOnce(response);
    vi.stubGlobal("fetch", fetch);
    return { fetch, ...(await import("./load")) };
  };

  it("loads and checks each file once", async () => {
    const { fetch, loadPoses, loadSafety } = await load(Response.json(poses), Response.json(safety));
    expect(await loadPoses()).toEqual(poses);
    expect(await loadPoses()).toEqual(poses);
    expect(await loadSafety()).toEqual(safety);
    expect(fetch.mock.calls).toEqual([["/content/poses.json"], ["/content/safety.json"]]);
  });

  it("reports a failed or invalid file, and tries again on the next call", async () => {
    const { loadPoses } = await load(new Response("", { status: 404 }), Response.json([{ id: "x" }]), Response.json(poses));
    await expect(loadPoses()).rejects.toThrow("404");
    await expect(loadPoses()).rejects.toThrow();
    expect(await loadPoses()).toHaveLength(36);
  });
});
