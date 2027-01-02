# Drafts for the safety review

Clips and pictures without an approval are here, never in `public/`: `review/data/clips/<name>.bin` and
`review/poses/<poseId>/<body>/<name>.webp`. Their records in `content/media.json` have the public address, such as
`/data/clips/<name>.bin`, and the status `draft` or `pending-review`. The normal build leaves out the files and their addresses.

## Who signs off

Claude does, by Noah's decision of December 31, 2026. Wanda is an AI role: her text in `content/poses.md` stays the source for poses and
safety, but she no longer signs off. Since January 1, 2027 a fresh Claude
subagent reviews the drafts of every pose, without asking Noah each time. Codex reviews only performance and security. The agent that made a draft, and the
factory's reviewers, never sign off and never invent an approval. An approval has the reviewer name `Claude` and the reviewed hashes,
never Wanda's name, and the build refuses any other name, except `Codex` for its sign-off of Cat–Cow on that day.

## For the reviewer

Signed off by Claude on December 31, 2026, all forms and pictures on both bodies: Mountain Pose at commit 936cb69; Downward-Facing Dog
and Warrior II at 5d37ecd, with one female wrong form of each at f0cdfb3.
Their files are in `public/`, and their sheets stay here.

Signed off by Codex on January 1, 2027: Cat–Cow, all forms and pictures on both bodies, at commit 7bd7f9d. It is on a body whose spine curves. Codex refused an
earlier version, whose shoulders went behind the wrists in Cat. To watch if this body changes: the shins are up to 5.8 mm above the floor in Cat (limit 6 mm).

Signed off by Claude on January 1, 2027: Tabletop, all forms and pictures on both bodies, at commit 8a19b84. It is on the same body as Cat–Cow. To watch if it changes:
the trunk comes up in 2.1–2.4 s on the way out, and the reviewer asks not to make that faster.

Signed off by Claude on January 1, 2027: Child's Pose, all forms and pictures on both bodies, at commit 06ffaab, in place of the version of December 31, 2026. In that one the
hands moved 1–3 cm between hands and knees and the held pose, and dragged over the floor by 8–10 mm. For its next change the reviewer asks to move the hips back before the
first hand lifts, as in Tabletop, and not to make the way out faster.

Signed off by Claude on January 1, 2027: Chair Pose, all forms, pictures, and the note on both bodies, at commit 58e48fe. It is on the same body as Cat–Cow. For its next change the reviewer asks to
put the hand on the wall 2–3 cm higher on the female body, and to turn the camera of the modification 10–20° towards the side.

Signed off by Claude on January 1, 2027: Half Forward Fold and Standing Forward Fold, all forms, pictures, and the note on both bodies, at commit cce545c. They are on the same body as Cat–Cow. This Half Forward Fold is in place
of the version of commit 0b1f455. That version of Standing Forward Fold was refused: the belly went 4–8 cm into the thighs, and the way out of the modification was too fast and did not stop halfway. For the next change the reviewer asks:
- to keep the hands on the thighs while the figure breathes and moves. They lift by up to 15 mm in the modification of Half Forward Fold, where they are the support, and should stay within 5 mm;
- to slow the second half of the way up in Standing Forward Fold from 37° to about 33° per second;
- to blend the left and the right thigh in `fold()`, because one point of the male chest jumps by 9–10 mm in four frames. Nobody can see it at the normal size;
- to put the hands 4 cm farther back on the blocks on the male body, and to make the mark of "Upper back rounded" the same on both bodies, with the head farther from the chair's back.

Signed off by Claude on January 1, 2027: Warrior I, all forms, pictures, and the note on both bodies, at commit 2af1de7. It is on the same body as Cat–Cow. A first version at d31e8f7 was refused: see point 15. For the next change the reviewer asks:
- to put the hand on the wall 8–10 cm farther forward at the start, because the shoulder turns out by 76–79° there. This is the most useful one;
- to keep the elbows softly bent in "Ribs flaring" on the way out, where they bend and stretch twice, at up to 168° per second, and to move them more slowly;
- to keep more weight over the front foot in the step, or to make the step shorter: the weight is 23–25 cm behind the front heel when the back foot lands and leaves;
- to straighten the front knee more slowly on the way out (81° per second, and 97° in "Front knee forward");
- to keep the hands clear of the body when the page changes the form halfway through another change: they go up to 26 mm into it for a moment.

Signed off by Claude on January 1, 2027: Extended Triangle Pose, all forms, pictures, and notes on both bodies, at commit bb5686f. For its next change the reviewers ask
- to say in the note that the seat is firm and flat, that the chair stands on the side that the chest faces, and that its back is away from the learner; and to turn the block so that the fingers rest on it too;
- to move the arm in one smooth way to the seat and back: the elbow bends and stretches twice, and it is fastest (133–140° per second) when the hand comes back to the hip;
- to keep the elbow of the resting arm at 170° or less in the default form, where the breath stretches it to 173–174°, as the modification does;
- to spread the way up more evenly, never faster; to lay the fingertips of the upper hand on the hip; and to mark the upper back in the wrong form too.

Signed off by Claude on January 1, 2027: Extended Side Angle Pose, all forms and pictures on both bodies, at commit 3c10cff. For its next change the reviewers ask
- to bring the lower elbow of the male body forward by 10–15° in the modification, and never farther back: the upper arm is 46° behind the chest (34° on the female body);
- to keep the chest of the wrong form at its turn of 14.9°, which is the top of Wanda's 10–15°;
- to move the lower arm in one smooth way: the elbow bends and stretches twice, at up to 131° per second;
- to let the trunk come up without the stop halfway, never faster; to bend the upper wrist of the female body less (59–65° now);
- to show the stretched muscles on the review sheets too. In Warrior II, the front knee goes 19–21 cm past the ankle during the step: look at it when that pose changes.

Signed off by Claude on January 1, 2027: Wide-Legged Forward Fold, all forms, pictures, and notes on both bodies, at commit 9bccf7b. For its next change the reviewer asks
- to give the arms more time between the hips and the chair, without a faster trunk: on the way out the elbow bends and stretches twice, at up to 221° per second. This is the most useful one;
- to let the fingertips rest on the blocks too (they hang 2–4 cm over the far edge), and to leave 1–2 cm between each block and the side of the seat;
- to keep the head 15 cm or more from the back of the chair (10–11 cm now);
- to mark the inner thighs or the feet in the wrong form instead of the hips, and the same on both bodies;
- to bend the wrist of the female hand on the hip less (86° now).

Signed off by Claude on January 1, 2027: Staff Pose, all forms, pictures, and notes on both bodies, at commit 32932a6. For its next change the reviewer asks

- to move the rolled blanket another 2–3 cm toward the hips, or make it slightly thicker: it touches the upper calf, with a gap under the knee crease;
- to put more of the bend low in the spine in "Lower back rounded", and not to make it stronger on the female body;
- to put the middle of the seat contact under the hip joints or slightly behind them, also in the next sitting poses (2–3 cm in front now);
- to move the blocks 1–2 cm closer, if the hips stay clear: the thumb side of the hands hangs over the inner edge;
- not to raise the shoulders more in "Shoulders shrugged" without higher blocks (the female wrist bends 81°).

Signed off by Claude on January 1, 2027: Easy Pose, all forms, pictures, and notes on both bodies, at commit b890f76. For its next change the reviewer asks

- to turn the camera of the wrong form more to the side or back: on the male body only a thin strip of the red mark shows;
- not to turn the female ankles further (50° in all now);
- to bend the male wrists less in the crossed-leg forms (70–74° now);
- to bring the ears over the hips: they are 4–5 cm behind them in the hold;
- not to move the hips farther back on the chair: on the male body about 2 cm are free at the backrest;
- for all poses, to give a modification its own alt text: on the chair a screen reader still says "cross-legged on a folded blanket".

Signed off by Claude on January 1, 2027: Bound Angle, all forms, pictures, and notes on both bodies, at commit 778d216. For its next change the reviewer asks

- to move the blocks 1–2 cm forward, mainly for the female body: the middle of the contact is just 3 cm inside the front edge;
- to bend the male wrists less (76° and 81° now, and 65–69° in Easy Pose by the same method);
- to let the feet roll later on the way, and not to turn the ankles further (up to 62° for a moment in the male modification);
- to rest the weight under the sitting bones, here and in Easy Pose: the contact is 9–15 cm from the middle, and the check should accept a narrower band;
- to spread the movement of the legs over more of the way in: most of it takes about 2.5 s;
- to say at the modification that the clip shows the feet farther away, and not the chair.

Signed off by Claude on January 1, 2027: Knees-to-Chest, all forms, pictures, and the note on both bodies, at commit 7957b62. For its next change the reviewer asks

- to lift the head a little less in "Head lifted" (`head_up` about .047): the skull rises 4–5 cm on average, but the skin that lay on the blanket rises 5.6–5.9 cm. The check should measure the skull without the nape.
- to keep the legs where they are on the male body, where the belly is only 3 cm from the thighs.
- to give the hands more room in "Hands on knees": on the way in the male hand goes 12.0 mm into the knee (limit 12 mm), and on the way out it moves at 1.98 m/s (limit 2 m/s).
- to make the elbow and the wrist of the female body turn more calmly, and to keep the right hand out of the buttock, where it goes 9 mm in.
- to split the exhale on the way in, which lasts 6 s, and to lay the fingers closer to the thigh.
- to name the blanket in the text too: the correction says "Rest your head on the mat".

Signed off by Claude on January 1, 2027: Supine Spinal Twist, all forms and both sides, pictures, and the note on both bodies, at commit 5de6cd0. For its next change the reviewer asks

- to open the male knees by 1–2°, or to let the thighs flatten: the inner thighs overlap by up to 19 mm, 13–22 cm below the hip joint. It looks like soft thighs that press together. The check measures only firm points there, and should measure these too.
- to keep the elbows at 170° or less in the hold: the male right arm reaches 171.5°, and in the wrong form an arm reaches 174°.
- to round the turn of the male elbow on the way out, at frame 608.
- to lower `LIMITS.stop` from 5 mm to about 1.5 mm. First the modification of Warrior II needs a calmer last frame, which now moves 4.8 mm.
- to raise the far end of the bolster a little, so that the lower ankle rests too.

Signed off by Claude on January 1, 2027: Corpse Pose (Savasana), all forms, pictures, and the note on both bodies, at commit 8ada124. For its next change the reviewer asks

- to breathe out halfway through the exit, which is one inhale of 5 s now;
- to let the back of the thighs rest on the bolster too, which now carries only the top of the calves;
- to keep both sides of the pelvis on the mat while only one leg is straight: the side of the bent leg comes up by 10–13 mm;
- to add Wanda's "roll to one side before getting up slowly" to the note, because the clip ends on the back.

Signed off by Claude on January 2, 2027: Tree Pose, all forms, pictures, and the note on both bodies, at commit a39dfaa. For its next change the reviewers ask

- to turn the forearm of the wall hand by 170° or less: 180° is the very end of the range, and the female arm is at 170° now;
- to bring the wall elbow a little forward at the start of the modification, where the upper arm is 28° behind the chest;
- to let the raised forefoot rest on the shin, where it is 9–17 mm away now, and to keep the male heel off the other ankle, which it brushes by up to 5 mm;
- to lay the fingers of the female hand on the hip: they stick out by about 5 cm, and only the palm rests;
- to smooth the jagged skin in the female armpit, which Warrior II has too.

Signed off by Claude on January 2, 2027, at commit e2ec9af: new arms for the modification of Warrior I, and for all forms of Supine Spinal Twist and Corpse Pose, with their pictures and notes on both bodies. See point 26. For their next change the reviewers ask

- to bring the wall hand or the elbow of Warrior I a few centimetres forward at the start, where the shoulder turns out by 75–79° while the upper arm is 29° behind the chest, and to keep its forearm at 170° or less;
- to keep the face within 3° of straight up again in the male Corpse Pose (4.6° now) and twist (5.8°);
- to lift the male elbow less in Corpse Pose, and to keep more room between the male hand and the blankets in the twist (1 cm now);
- to let `SIDEWAYS` in the builder see hands that rest on the body too: the hand on the hip bends 28–29° to the thumb;
- to repair the jagged skin in the armpit of the mesh, mainly the female one.

Signed off by Claude on January 2, 2027: Low Lunge, all forms, pictures, and the note on both bodies, at commit 9bfd034. For its next change the reviewer asks

- to give the female figure more room in the step: her forearm presses up to 11 mm into her own shin for a moment, and the foot passes the block at 14 mm, or 7 mm in "No knee padding". Blocks 1–2 cm farther apart and a slightly higher foot would do both;
- to keep the elbows on the blocks at 170° or less, which reach 174° in the step;
- to smooth a few points of the skin at the groin of the male figure, which jump by up to 25 mm in one frame in "No knee padding";
- to let the check of the forearms test every point, and `tips()` in the builder every frame: the push is 0.9 cm inside the base at one frame of "No knee padding";
- to say "with the long sides running front to back" in the note;
- to split the breath on the way out, which is one exhale of 6.5 s;
- to make the mark of the arched back larger in the three-quarter view.

Signed off by Claude on January 2, 2027: Supported Garland Pose, all forms, pictures, and notes on both bodies, at commit 0c07c15. For its next change the reviewer asks

- to keep the forward lean before the figure sits and gets up, because the balance depends on it;
- to look again at four or five points of the skin at the groin of the male figure, which jump by 5–18 mm in one frame (frame 166 of the modification).

Signed off by Claude on January 2, 2027: Puppy Pose, all forms, pictures, and the note on both bodies, at commit 0e783fc. Remarks for its next change: take about 2 s for the first part of the way out of the modified version, where the chest comes up 26° in 1.2 s, and never make it faster; say in the note that the low side of the block replaces the medium height in the text; keep the supporting elbow straighter while the other hand walks; and do not round the upper back of the male body more.

Signed off by Claude on January 2, 2027: Thread the Needle, all forms, pictures, and notes on both bodies, at commit dd973ab. A first version, at commit aaf7256, was refused. For its next change the reviewer asks

- first, to tip the head less onto its crown, which is 32° (male) and 26° (female) below level, with an aim of at most 20°: with a slightly higher head blanket, or a chest that slopes less;
- to split the last inhale, which lasts 7 s;
- to let the male shoulder of the wrong form come down sooner, which is 4.9 mm above its blanket at frames 270 and 510, and to move the middle of the female head farther from the back edge, which is 3.4 cm away there;
- to slow down the threading hand, which reaches 1.5 m/s, and to fold its elbow less than to 41–48°;
- to smooth the skin behind the armpit on the way in, around frames 150–203;
- to call the props blankets in the props line too, and to say in the note that the other hand also steps 9 cm ahead;
- to end where the figure starts, which differs by about 2 cm.

Signed off by Claude on January 2, 2027: Cobra Pose (Low), all forms, pictures, and notes on both bodies, at commit aaba0b4. For its next change the reviewer asks

- to bring the hands a little closer, because the elbows are 7–9 cm (male) and 9–10 cm (female) away from the trunk;
- to end where the figure starts: the elbows differ by 1.4° there.

Signed off by Claude on January 2, 2027: Bridge Pose (Low), all forms, pictures, and notes on both bodies, at commit 98bbef6. For its next change the reviewer asks

- that `npm run check:clips` also measures an upper arm against the soft skin at the side of the trunk. It looks only at firm skin, and the man's left arm is about 5 cm in his side at a few points, where no view shows it;
- that the man's blanket stays as low as it is, because a higher one would bend his neck more in the hold;
- for a way down without the short pause halfway, if it is easy.

Signed off by Claude on January 2, 2027: Sphinx Pose, all forms, pictures, and notes on both bodies, at commit 5b67779. For its next change the reviewer asks

- not to raise the chest more, because the ribcage is stiff and all of the bend is in the lower back;
- that the elbow that carries alone slides less, for example with more of the chest's way after both forearms are down;
- for more than 1 cm between the man's hands and the blanket, and slower steps in the modification;
- that the note says that the blanket is for the start and the end.

Signed off by Claude on January 2, 2027: Seated Forward Fold, all forms and pictures on both bodies, at commit 6c4bef3. For its next change the reviewer asks

- that no triangle of the closed hands is turned over on the side of the middle finger towards the index finger, where a few of up to 45 mm² are now;
- for a smoother strap at the outer edge of the feet, where its edge goes up to 10 mm into the man's foot;
- that the strap keeps its length during the change to the first wrong form, where it is up to 58 mm shorter halfway, and that the check measures this;
- that the man's chest stays clear of his thighs in the second wrong form, where it goes up to 14 mm into them.

**Waiting for review:** nothing.

[SIGNOFF.md](SIGNOFF.md) lists every clip with its pictures. Use the checklist in section 6 of [content/poses.md](../content/poses.md).
To see them move, run `npm run review`, or put the result of `npm run review:build` on a private address.

The clips follow Wanda's keyframes and times. These points, where her text left a choice or the figure has a limit, were part of that review:

1. **Child's Pose, head support:** the chest is about 22° above the floor, and the head is about 10° from the line of the chest, so the neck
   stays in line with the spine. The forehead is then 29 cm above the floor. So the medium block of 15 cm stands on a second block on its low,
   wide side (10 cm), on one folded blanket of 4 cm. A note next to the pose says so. It is not Wanda's text.
2. **Child's Pose, legs:** the knees are wide, and the heels are under the hips with a small gap. The kneecaps and shins rest on the blanket, and the
   feet go over its back edge to the floor. The palms land beside the blanket under the blocks and stay there until the way out, where the first hand
   is at least 15 cm up before the second palm leaves the floor. Behind the knee, the thigh and calf flatten where they meet, as soft flesh does.
3. **Child's Pose, modification:** a folded blanket of about 3 cm also fills the gap between the hips and the heels. The head support is the same,
   the chest is about 21° above the floor, and the head is about 12° from its line.
4. **Mountain Pose:** the crown rises 2.4–3 cm. The figure has no spine that straightens, so its trunk and neck get longer by 3 cm in all, and
   it starts a little rounded. In "Ribs pushed forward", the lower ribs and the whole chest go about 2.5 cm forward. The red mark covers
   the lower ribs in front and the lower back. The sheet of a wrong form also has a view from the back.
5. **Elbows** are softer than straight on hands and knees, so that they never look locked while breathing. In Child's Pose they are at about 153° there.
6. **Cat–Cow:** the spine has three joints between the pelvis and the chest, so the whole back rounds in Cat: at its highest about 8 cm (male) and 4 cm (female)
   above the line from the sacrum to the upper back. At the start the trunk slopes about 8° up to the shoulders, and the natural hollow of the lower
   back stays, about 2 cm (male) and 4 cm (female). In Cow the belly comes down 3.7 cm (male) and 3.6 cm (female), and the neck bends back about 13°.
   In Cat the hips come 7 cm (male) and 5 cm (female) forward, so that the shoulders stay over the wrists, within 3 cm. The knee angle is then about 97°.
7. **Downward-Facing Dog:** the feet step back one after the other before the hips rise. The toes of the figure are rigid, so the whole foot turns, and
   a note in Wanda's words says to tuck the toes.
   In "Weight shifted toward hands", the shoulders are 4–5 cm further forward than in the correct pose, not past the wrists: that would be close to a plank.
   In the modification at the wall, the head stays above the heart.
8. **Warrior II:** the feet step out one after the other. The head turns about 62°, short of the front hand, and the pelvis turns 12° to the front foot.
   The modification has a shorter stance and a front knee of about 142°. The skin at the armpit has a jagged edge when the arms are up, which hides nothing.
9. **Tabletop:** the elbows are at about 168°, softer than Wanda's 175°, so that they never look locked. The arms are longer than the thighs, so the trunk slopes about 7° up to the
   shoulders. The natural hollow of the lower back stays, about 1 cm (male) and 3 cm (female). On the way out the hips go 5 cm back, and the first hand is about 15 cm up before the second palm leaves the floor.
   A first version was refused, because both hands left together and the fingers dragged.
   In "Hands too far forward" the hands are 7 cm ahead and the shoulders stay, so the page slides the hands when the learner changes the form. In "Back slightly sagging" the belly comes down 3.5 cm.

10. **Chair Pose:** the knees are at 125° and the torso leans 27–28° from vertical, with the weight over the middle of the feet. The kneecaps stay 1–3 cm behind the tips of the toes. The hips are
   about 23–25 cm above the seat. The chair stands just behind the calves and nothing touches it. A note next to the pose says to put it against a wall. It is not Wanda's text for this form, but for her first modification.
   The modification is her second one: a shallow bend of 150°, with one hand on a wall from the start, the palm a little above the shoulder, because "touch the seat" would need a figure that can sit.
   A first version of the modification was refused: the hand was at the height of the ribs, and the wrist bent back by up to 120°. Now the reviewer measured 63–66° in the hold.
   While the figure stands upright and the hand carries almost nothing, it is at most 84° (male) and 87.5° (female). The build refuses more than 85° for any hand that carries weight, but its own measure reads up to about 4° less. The left hand is on the wall, so that the picture shows it.
   In "Weight toward toes" the heels are 1.5–1.8 cm up. The foot is rigid, so it rolls over the tips of the toes. In "Ribs flaring" the pelvis tips 7°, and the red mark is the one of Mountain Pose: the lower ribs and the lower back.
11. **Half Forward Fold:** Wanda's text put the hands on high blocks with the torso 20° above horizontal. Both cannot be true with a flat back: the hands need a support of about
   48 cm, and a high block is 23 cm. So the hands are on the seat of a chair (45 cm), which her cue allows, and keyframe 3, the wrong form, and the alt text now say chair. Her safety text named a "higher chair version", which is not one of the clips. Since January 2, 2027 it describes the higher version as the modifications do, by Noah's decision.
   The torso is 17° above horizontal, and the knees are at 149.5° instead of about 155°, so that the wrists bend back less. A note next to the pose says to use a stable chair without wheels on
   a surface where it cannot slide, and to keep the face clear of its back. It is not Wanda's text. It does not say "against a wall", because the head would then be about 7 cm from the wall.
   The modification is her second one: hands high on the thighs, torso 45°, knees 150°. Her first one, the chair at 45°, would look like the correct form.
   New since the approved version: the feet are 1.3 cm farther out, so that the thighs do not touch when standing; the belly rests on the thighs; the hands of the modification are 5 cm higher; the mark of
   "Upper back rounded" leaves out the lower back; and the note names the face.
12. **Standing Forward Fold:** the hands are on medium blocks (15 cm) that stand with their long side forward. The torso is about 20.5° below horizontal, the upper end of Wanda's 20–30°.
   The feet are 3 cm farther out than in Half Forward Fold, the toes point 8° out, and the weight is 2 cm in front of the middle of the feet, so that the belly has more room.
   The modification is her first one: hands on a chair seat, torso 17° above horizontal, with the same note.
   In "Legs straightened" the knees are at 167° and the torso goes about 5° lower, so that the hands stay on the blocks.
13. **Belly on the thighs:** in a deep fold the belly and the thighs of the figure flatten where they meet, as soft flesh does (`fold()` in the player). Without it the belly of Standing Forward Fold goes up to 8 cm into the thighs.
   The check now measures the trunk against the thighs in both directions with every point, at most 12 mm, and the groin, at most 46 mm. The folds have at most 4 mm and 40 mm.
   Child's Pose and Downward-Facing Dog were approved before this check with a little more, so they have their own limits in `src/content/motion.ts`.
14. **Way out of both folds:** it stops halfway with the hands on the thighs: at 45° from a chair, and at 30° from the blocks. The fastest part is 33° per second in Half Forward Fold, 26° in the modification of
   Standing Forward Fold, and 37° in its correct form, whose way out takes Wanda's 6 s. The hands cannot reach the thighs at the lowest point, so the torso rises while they travel back to them, the left hand just before the right.
   The lower back keeps a hollow of about 3 cm. The wrists bend back by up to 75° by our own measure, which reads up to about 4° less than a reviewer's. Her long exhale of 6–8 s is split into shorter breaths, so that nobody tries to hold it.
15. **Warrior I:** the front knee is at 122° over its ankle, and the back knee at 168°. The back foot is 91 cm (female) and 97 cm (male) behind, 19 cm beside the middle, and turned out 45°. The pelvis stays 16° open to the
   back leg, and the chest turns back to the front by 12°, because Wanda asks for hips that face forward only as far as comfortable. The torso leans 1–2°.
   The weight goes to the front foot first. The left foot steps back once, its toes land and stay, its heel comes down, and only then the front knee bends. The way out is the same in reverse. The hands rest on the sides of the hips.
   The modification is her first one: the back foot is 54–58 cm behind, the front knee at 150°, and the right hand on a wall all the time. The wall is beside the figure, because one in front would be in the way of the front foot and knee.
   It is beside the front leg, so that it never hides the figure. A note next to the pose says to stand close enough. It is not Wanda's text. The hand is as high as the face, with the fingers
   up and 31° forward. It is beside the shoulder at the start and 28–31 cm in front of it in the hold. The shoulder turns out by at most 79°. The wrist bends by at most 57° in all, and by at most 26° to the side of the little finger. The forearm stays at least 2 cm off the wall. See point 26.
   In "Front knee forward" the knee is 3.5 cm ahead. Wanda's text also says "just over or slightly past the toes", which would be 16–19 cm. The number is the mild one, so the clip follows it.
   In "Hips turned farther forward" the pelvis turns 10° more, and the chest keeps its direction. In "Ribs flaring" the arms are up at about 45°, because her text shows it in the optional version with raised arms. The correct form keeps the hands on the hips, so the
   arms swing up when the learner changes the form (`swing()` in the player). The pelvis tips 6–7° and the ribs go 2–3 cm forward. Its mark is now the lower ribs and the lower back instead of the whole torso. On the way out the arms come down in two steps, in about 2 s. The way out takes 4.5 s instead of her 4 s, so that the step is calm.
   A first version was refused: the back foot lifted a second time after its toes had landed, the hand on the wall was 12 cm behind the shoulder, which turned it out by up to 122°, the arms shrank when the page changed the form, and they came down too fast.
   The check now finds the first three.
16. **Extended Triangle Pose:** Wanda's text put the hand on a high block with the torso 35–45° above horizontal. Both cannot be true with straight legs: a block of 23 cm gives only 15–24°. As in Half Forward Fold, the default keeps her
   number, which is the milder range, and the hand is on the seat of a chair (45 cm). The torso is at 39° (female) and 44° (male). Keyframe 3, the first cue, the wrong form, and the alt text now say chair. No safety wording changed.
   The stance is as wide as in Warrior II and stays, so no foot steps. The knees are at 170° and 172°. The pelvis is open to the back leg, the chest turns up by about 7°, and the left hand stays on the hip.
   The chair stands on the chest side of the shin, with its back away from the figure. Its back is an open frame, so that the hand and the front leg stay visible. A note says to use a stable chair without wheels where it cannot slide. It is not Wanda's text.
   The modification is her first one, raised in the same way: a block on its wide side (10 cm high) on the seat, and a front knee of 160°. The torso is then at 52° (female) and 55° (male), about 12° higher. Its text now says so, and the note says where the block lies.
   A first version was refused: the block stood on its narrow side at the very front edge of the seat, and the note said "in the middle". Now all of it is on the seat, about 6 cm behind the front edge. A shorter stance would bring the torso down again, so the stance stays.
   Her second one, the upper hand on the hip, is already in every form.
   In "Chest leaning down" the chest turns about 14–15° to the floor and the back is 6° rounder. The legs, the pelvis, and the hand stay.
   On the way in and out the arm points down to the seat halfway, so that the trunk never waits for the hand. The trunk turns by at most 30° per second.
   The obliques of the lower side work, because they turn the chest up, and those of the upper side stretch. The hamstrings of the front leg stretch.
17. **Extended Side Angle Pose:** the front knee is at 120° over its ankle, the back knee at 171°, and the torso at 37° (female) and 39.5° (male). The feet are 79 cm (female) and 86 cm (male) apart. That is less than in Warrior II, because the tilted pelvis lifts
   the back hip, and a wider stance would bend the front knee more or lock the back one. The feet stay where they are from the start, so no foot steps.
   With these feet, a knee over its ankle bends to only about 139° while the trunk is up, and to 120° as the pelvis tilts. So the second keyframe in `content/poses.md` says about 140°, and the third one about 120°. The knee never goes more than 2 cm past the ankle in the whole clip.
   The right forearm lies straight across the front thigh, and the hand hangs on the inside. It touches through the whole hold, and its skin gives way by less than 1 cm at the deepest point. The elbow is 14 cm (female) and 7 cm (male) above the knee joint, so that nothing rests on the kneecap.
   The male body has a thicker thigh and a longer arm. So its torso is 2.5° higher, and its right shoulder draws in by 2 cm.
   The modification is her second one: a front knee of 140°, which stays 7 cm behind its ankle line, the torso at 56°, and the palm across the thigh, all of it at least 5 cm above the knee joint. The wall is 3 cm behind the elbows at the start, 4 cm (male) and 6 cm (female) behind the nearest part of the body in the hold, and nothing touches it. The breath brings the elbows up to 1 cm closer. A note says how to
   use it. It is not Wanda's text. Her first modification, the hand on a high block outside the foot, would bring the torso lower than the forearm does: a block of 23 cm is about 35 cm lower than the thigh. Her safety text also named that block. Since January 2, 2027 it names the shallower version near a wall instead, by Noah's decision.
   In "Chest turning downward" the chest turns 12–13° to the floor, which is 14.9° around the line of the trunk. The legs, the pelvis, and the forearm stay.
   The way out takes 4.4 s instead of her 4 s, so that the trunk turns by at most 38° per second.
18. **Wide-Legged Forward Fold:** Wanda's text put the hands on medium blocks, with the torso 10–20° above horizontal and the knees at about 165°. Both cannot be true: even on high blocks of 23 cm, a level back needs knees that bend much more. As in
   Half Forward Fold and Extended Triangle Pose, the default keeps her numbers, and the hands are on the seat of a chair (45 cm). The torso is at 15–17° and the knees at 164°. Keyframe 3, the first modification, the wrong form, and the alt text now say chair. No safety wording changed.
   The ankles are 62 cm (male) and 58 cm (female) apart, about 1.5 times the width of the shoulders, and the feet point forward and stay. The hands are on the hips until the torso is at 40°, and then go around the thighs to the seat. The head stays at least 10 cm from the back of the chair.
   The modification is her first one: a block on its wide side under each hand, on the seat, with the torso at 28–30° and the knees at 160°. A note says how to place the chair and the blocks. It is not Wanda's text.
   In "Stance a little too wide" the feet are 17.5 cm farther apart in the whole clip, so they move when the learner changes the form. The knees stay as they are, and the torso is 3.5–4° higher, because the hips are lower.
   The way out takes 5.6 s instead of her 5 s, and passes through 40° with the hands back on the hips, so that the trunk turns by at most 38° per second.
19. **Staff Pose:** the first pose that sits. The skin under the sitting bones rests on a folded blanket of 5 cm, and the heels stay on the floor while the feet flex from about 60° to 84°. The pelvis is upright, the torso at 86–88°, and the knees at 167°.
   Wanda's text put the hands on the mat beside the hips. The arms of both bodies are too short for that on a raised seat: a flat hand on the floor would pull the body down and lock the elbows. So the hands are on blocks, 10 cm high for the male body and 15 cm for the female body, which has
   shorter arms. The elbows are at 138–141°, and 132–135° in the modification, so that they still bend in "Shoulders shrugged" (159–168°). Keyframe 2, the last cue, and the alt text now say blocks. No safety wording changed. A note says how high the blocks should be, and that the hands can rest on the thighs instead. It is not Wanda's text.
   The modification is her second one: the knees at 150° on a rolled blanket. Her first one, a raised seat, is already in every form.
   In "Lower back rounded" the pelvis tilts 15° backward and the back bends 32° more on the male body and 40° more on the female body, whose lower back is more hollow. The hollow goes from 4.1 to 0.9 cm and from 6.6 to 2.3 cm, measured on the skin. The first version bent only 20° more and still looked like a good back, so a
   reviewer refused it, and the check now measures the hollow. The red mark is only on the lower back. In "Shoulders shrugged" the shoulder joints rise by 2.6 cm: with 3 cm the elbows were almost straight.
   The hands go around the thighs, and the way in and out takes 3.5 s instead of her 3 s, so that the arms are calm: the elbow bends by at most 110° per second, and 128° in "Shoulders shrugged".
20. **Easy Pose:** the first pose with crossed legs. The right shin is in front, and the legs never move. The figure sits on a folded blanket of 12 cm, and the hip joints are 3–5 cm (male) and 9 cm (female) higher than the knees. The outer front part of each foot is on the floor.
   The pelvis is upright. At the start the upper back is a little rounded and the head lower, and the way in makes the figure tall. The palms rest on the thighs above the knees in every frame, also in the modification.
   The modification is Wanda's second one: a chair with both feet flat. The first draft showed her first one, a higher seat with blocks under the knees. The shins go down to the crossed feet, so each knee touched only the inner edge of its block, and the block touched the other foot. A reviewer refused that. The page still has it in words.
   In "Slightly slumped" the pelvis tilts 10° backward and the upper back tips 14° more forward, with the head forward. The hollow of the lower back goes from 4.2 to 1.7 cm (male) and from 6.6 to 4.1 cm (female), whose lower back is more hollow. The red mark is on the back from the waist to the shoulder blades.
   These clips use a new body, `palm-bend-spine-hips`. On the other bodies the buttock turns along with a thigh that turns outward, and it floated above the blanket here. Its skin at rest is the same.
   In the first draft the right side of the male seat was 5 mm in the air. The check looked at the seat as one part and did not see it. Now it wants the skin under each sitting bone on the seat. It also compares the seat of a wrong form where it rests on the prop, not at the lowest skin of the thighs, which hangs beside the blanket here. All clips of the other poses pass both.
   In the second draft the rear foot of the female body went 11–15 mm into the other calf, and in the modification the hands came up to 15 mm off the thighs with each breath. The check now measures how far crossed legs go into each other, with a limit of 3 mm for the fifth deepest point, and how far the hands are from the thighs in the whole clip.
21. **Bound Angle:** the soles of the feet touch at the heel and at the ball, and the feet lie on their outer edges, with the heels about 1 cm higher than the balls. The figure sits on a folded blanket of 14 cm (male) or 12 cm (female), and the hip joints are 6–7 cm higher than the knees. The heels are 32 cm in front of the pelvis.
   A block of 10 cm is under each outer thigh, as Wanda's first modification says, and not under the knee: there the thigh is almost level, so it lies at least 3 cm inside every edge. The blocks stand ready from the start.
   The hands rest on the thighs, where the text said shins or ankles: with an upright back the arms of both bodies are 4–15 cm too short for the shins. The cue, two keyframes, and the alt text say thighs now. No safety text changed.
   On the way in the knees fall open while the feet slide in, so that no thigh presses into the belly, and the thighs come down onto the blocks last. The hands stay on top of the thighs, which turn below them. The way out is the same, backward.
   The modification is the first half of Wanda's second one: the feet are 8–9 cm farther away, and the blocks go along with the thighs. The chair of its second half is the modification of Easy Pose, and here the page has it in words.
   In "Feet pulled closer" the feet are 5–6 cm closer on the same blocks, and the red marks are on the knees. In "Chest collapsed" the pelvis tilts 4° backward and the upper back tips 13° more forward, with the shoulders 1.5 cm forward.
22. **Knees-to-Chest:** the first pose on the back. The pelvis, the shoulder blades, and the back of the head rest in every frame, and only the neck moves in the wrong form Head lifted.
   A folded blanket is under the head, 9.5 cm (male) or 2 cm (female). Wanda's text has the head on the mat and does not name a blanket here. Without one the male face would tip back by more than 20°, because that body has a very thick back. With it, the face looks at the ceiling within 3°. The note at the clip says to leave it out if the head rests well on the mat.
   The hips are bent by 107–109° and the knees are at 100°. Each hand holds its own thigh from behind, a little to the outside, with soft elbows. Halfway to the knee and farther, the thighs stay 3 cm (male) or 6 cm (female) away from the trunk.
   One leg comes up after the other, and the left one goes down first. Each hand leaves its thigh while that leg goes down, and goes around the hip.
   The modification is Wanda's first one: only the right leg comes up, and the left foot and hand stay on the mat. Her second one, the strap, is on the page in words.
   In the wrong form Hands on knees the legs stay. The arms reach higher there, so the shoulder blades roll and the chest is up to 1.3 cm higher.
   The hands go around the outside of the legs and come down onto the kneecaps from above. They do the same when the learner changes the form.
   The groin may fold into the thigh by 5 cm here, where the limit is 4.6 cm for other poses. It is 4.9 cm on the female body.
23. **Supine Spinal Twist:** the first twist on the back. The pelvis turns by 30° and the knees by about 40°, while the chest stays flat. The upper knee is at 37° and the lower one at 43°, because the legs lie on each other.
   Wanda's text has the knees on a bolster. Here the bolster lies along the lower shin and starts 11 cm below the knee, so that it holds the weight of both legs without pressing on the joint. It lies on folded blankets that are as high as this takes, about 12–14 cm.
   The bolster stands ready from the first frame, where the arms would be. So the arms start 31–34° from the trunk, with the hands just outside the bolster, and not close beside it. They open to a T from there, with long, soft elbows and a few centimetres over the mat.
   In the T the backs of the hands, the forearms, and the elbows are on the mat. The thick back of the male body keeps his shoulders higher, so his fingers point down by 29° (female: 18°).
   The same folded blanket as in Knees-to-Chest is under the head, with the same note, for the same reason.
   The modification is Wanda's second one, with one leg: only the right leg comes up and goes over, and the left foot stays. Her first one, a prop under the knees to limit the range, is already in the pose, because her keyframes ask for the bolster.
   In the wrong form the left shoulder comes up by 2–3 cm. The chest turns by only 2–3° for that, and the shoulder blade does the rest. With more turn in the chest the head would leave its place.
   On the way in and out the pelvis turns in place, and the skin under it slips to the side by 4–6 cm, so that the spine stays in line. There the check looks at the middle of the whole pelvis instead of the skin that touches.
24. **Corpse Pose:** the calmest clip. Only the legs move: the heels slide forward over the mat, one after the other, and come back in the same way. Nothing leaves the mat. The knees end at 172°, the feet fall outward by 22°, and the heels are 20–22 cm apart.
   The arms rest in one place the whole time, 25° from the torso with the palms up. Wanda has them beside the body at the start and 20–30° away in the pose. This is close enough to both, and moving them would only disturb the rest.
   The same folded blanket as in Knees-to-Chest is under the head, with the same note. Here Wanda's text asks for a support.
   The modification is Wanda's first one: a round bolster of 15 cm under the knees, which bend to 145°. It stands ready between the bent legs and the pelvis. The blanket for warmth is on the page in words, because it would hide the body.
   In the wrong form the shoulders are 2–3 cm closer to the ears in the whole clip, and the arms come along, so that the hands still rest. Wanda's text has no muscles for this pose, so the correct form shows no color.
   On the way in and out the skin under the pelvis moves along with the thighs, so the check looks at the middle of the pelvis, as in the twist.
25. **Tree Pose:** the first balance on one leg, and the first foot that rests on the other leg. The left leg stands. The weight is over that foot before the right foot leaves the floor: the right foot turns out on its toes first, as Wanda's second keyframe says, and its heel comes up beside the left ankle.
   Then the sole goes to the inner calf on a small arc around the standing leg. The highest point of the foot is 5–6 cm below the middle of the knee. The knee points 70° outward, and the ankle points the toes by about 43°, which is near the end of what an ankle does, so the toes do not press on the thinner part of the shin.
   The pelvis is level. It is 3 cm outside of the left ankle, because the raised leg weighs on the other side.
   The modification is Wanda's first one: the kickstand with one hand on a wall, from the first frame to the last. Her text allows a wall or a chair, and a wall cannot slide. The wall is on the side of the raised leg, so that it is behind the figure in the side and three-quarter views. The other hand is on the hip.
   The wall hand is at shoulder height, straight out to the side, with the fingers almost up. In the first draft the fingers pointed forward, and the forearm was turned 65° farther than an arm can. The builder now stops at 180°, where the palm looks down.
   In the wrong form the pelvis goes 3.5 cm to the side of the raised leg, and the chest stays. Wanda's text says "the pelvis of the raised-leg side … sideways", without a direction. The weight is then about 2 cm beside the middle of the foot, and still over the foot.
   The red color is on one side: the standing leg works, and the raised leg stretches.
26. **New arms in three approved poses:** the check from point 25 found forearms that were turned farther than an arm can. Only the arms change, and the trunk moves along by less than 1 cm.
   In the modification of Warrior I the forearm at the wall was at 242–259°. It is at most 172° now, with the hand higher and the fingers up and a little forward. The upper arm is at most 29° behind the chest, as before.
   A first version had the fingers straight up, and the reviewer refused it: in the hold the wrist bent 45–47° to the side of the little finger, and a wrist reaches 30–40°. The builder measures this now and stops above 30°. All other poses stay below 23°. In a second version the male forearm went 4.5 mm into the wall while the weight shifted. The clip check took the forearm for a part of the hand that rests there. It measures the forearm by itself now.
   In Supine Spinal Twist and Corpse Pose the palms looked up while the elbows pointed outward, so the forearms were turned 13–55° past the palm up. The elbows point to the mat now, and the forearms are at -5° to 6°. The builder stops below -10°.
   These elbows stay below 164°. Straighter, the skin of the forearm snaps by 9 mm, which the first version of the twist did at one frame.
   In the wrong form of the twist the chest turns by 1.9° (male) and 2.8° (female), and the shoulder blade does the rest.

27. **Low Lunge:** the first lunge with one knee down. From hands and knees the right foot steps between the hands, and then the trunk comes up with the hands on the hips. The left knee, its shin, and the top of its foot stay down in every frame, on a folded blanket of 4 cm.
   Wanda's text has the front knee at 100–110° and also above its ankle. Both are not possible here: with the other knee on the mat the hips are about as high as the front knee, which makes 87° (male) or 85° (female) with the knee above the ankle. Her cue and her caution name the ankle, so that one counts. For 100° the knee would be about 10 cm behind the ankle.
   The hands rest on two high blocks on the way in and out, which Wanda's text names only in her first modification. With flat hands on the floor the thigh goes 5–9 cm into the chest. The first draft had the hands on their fingertips instead, and the reviewer refused it: the front leg went 3–4 cm through the upper arm, and each hand stood on one finger. On the blocks the chest is higher, the hands stay flat, and the front knee goes straight to its place above the ankle. The hands are just outside the shoulders, so that the knee has room between the arms. A note next to the clip says how to set up the blocks.
   The reviewer refused the second draft too. The ankle of the stepping foot bent up to 90° toward the shin, the blocks could tip to the outside, and in "Lower back slightly arched" the fingertips of the male figure went 14 mm into the thigh. Now the foot trails behind the shin until the shin is almost upright, and the ankle bends at most 27°. The hands are closer together, and the blocks stand a little to the outside and forward with their long sides forward, so that the push of each hand stays about 1 cm or more inside the base. The hands rest 2 cm higher on the hips.
   The reviewer refused the third draft as well. The foot that trailed went high over the blanket, and the knee folded to 152–158° in the air. The note put the blocks too far out, and in "No knee padding" the upper arm of the male figure went 14 mm into the thigh. Now the blanket is 36 cm wide instead of 50, and the foot swings 17 cm to the outside, past the blanket and back between the blocks, while the hip on that side lifts about 2 cm. The knee bends at most 137°, and 139° in "No knee padding", where the hips are 4 cm lower and the foot swings 23 cm. The weight shifts about 3 cm to the side of the kneeling leg, as it does in a real step.
   The check did not compare the upper arms and the hands with the legs, and the build did not look at ankles, at knees in the air, and at blocks that tip. They do now, and for arms and legs the check tests every point. Two approved poses bend an ankle more than the new limit of 40°, while the foot rolls over its toes: Downward-Facing Dog (71°) and Warrior II (51°). They keep their sign-off, and a later version should bend less. The sheets of this pose also show the middle of both steps.
   The hands go to the hips in a bow to the outside, past the front leg. The way out takes 6.5 s instead of her 5 s, so that the trunk comes down and the foot steps back calmly.
   The modification is Wanda's first one, with its second choice: one hand on a stable chair and the other on the hip. To stay low with both hands on the blocks would show the learner a round back in the hold. The chair stands ready beside the back leg, where the foot that steps does not pass, and the hand goes there from its block while the trunk comes up. In the earlier drafts it stood beside the front leg.
   In "Front knee too far forward" the hips go forward until the knee is 3.5 cm past the ankle, with the heel down. In "Lower back slightly arched" the lower ribs come 2–3 cm forward.
   In "No knee padding" the blanket gets flatter until it is gone. Wanda's text says "without changing the body position", but then the knee would hang 4 cm above the floor. So the knee and the hips come down with it, and the top of the back foot lies about 1 cm farther along. The front foot stays.
   The check looked at whether a hand slides only when the hand already rested at the end of a short time. It now also wants it to rest at the start, so that a hand that comes down is not taken for one that slides.
28. **Supported Garland Pose:** a shallow squat down to the front half of a chair, with the palms together. The feet stay flat, with the ankles 43–45 cm apart and the toes 22° out.
   - The seat is 51 cm high for the male body and 48 cm for the female body, because the text wants the hips at or slightly above the knees and the knees at 90–100°. On one height, one of the two bodies cannot have both. The note says how to choose a chair.
   - The trunk leans to 46° above the floor just before the figure sits, and again before it gets up, and not only to the 60–70° of the hold. Without that, the weight would be behind the heels while only the feet carry it. By the solver's model of the body it is about 5 cm in front of the backs of the heels until the seat rests. Other models of where a body has its weight differ by a few centimetres. On the seat the trunk comes upright in 1.7 s, and the skin of the thighs rolls back by 17–18 mm with the pelvis.
   - The hands come up by 3–7 cm while the trunk leans, and the elbows go out, so that the forearms stay at least 1.2 cm above the thighs. In the first version the forearms of the male body went 4 cm into them.
   - While the trunk leans, the undersides of the thighs rest a moment before the sitting bones, which are then up to 9 mm above the seat. In the hold the limit is 6 mm, as in the other seated poses.
   - On the way, the knees bend to 85–86°, a little more than in the hold, because the shins lean forward over the feet. The knees follow the line of the toes: once they bend by more than 50°, they are at most 2.4 cm to its inside. Nearer to standing they are farther inside, because a straight leg from the hip to a wide foot is.
   - The modification is the text's second one: a folded blanket of 2 cm under both heels, with the balls of the feet on the floor. The sole is rigid, so it tilts as a whole, and the chair is 1 cm higher, because the knees are higher too. The blanket ends 4 cm or more in front of the legs of the chair, and the note says to keep it clear of them. In the first version it went through them on the female body. The first one, a chair that keeps the squat shallow, is what the correct form shows already. A higher seat was tried: the thighs then slope down to its front edge, and the figure would sit on that edge.
   - The stance, the chair, and the blanket are in the clip from the start. The chair stands 11–14 cm behind the calves, so that the figure does not touch it while it stands.
   - After the first review, `npm run check:clips` tests every point of the hands and forearms against every point of the body, and it finds props that go into each other. The limit stays 12 mm. The denser test finds 12.0–13.2 mm in four approved clips of the male body, where soft skin touches. These have exceptions in `src/content/motion.ts` (`HAND_IN_BODY`).
29. **Hands beside the thighs, female body:** the denser test of point 28 found two approved clips where hanging hands go into the thighs. In Downward-Facing Dog at a wall they were up to 24 mm deep while the figure stands, and in "Ribs pushed forward" of Mountain Pose 14 mm, with a few points at 24 mm.
   The arms now hang about 2–4 cm farther out in those moments. Nothing else changed, and the clips of the male body are the same files as before.
   A fresh Claude reviewer approved both clips and both pictures on January 2, 2027. For a later version: the hands of the correct form of Mountain Pose, female body, are up to 10 mm in the thighs. That is within the limit, but the same small change would fix it.
30. **Puppy Pose:** from hands and knees the hands walk 28–30 cm forward, one after the other, while the hips stay over the knees. Then the chest comes down until the forearms rest on the floor and the forehead on a block.
   - The trunk slopes down by 21°, and the text asks for about 25–35°. The neck is the reason. With the forearms on the floor and the head 18° from the line of the spine, the forehead is 10 cm above the floor. A steeper trunk needs a head that bends farther back, or one that is nearly on the floor. The folded blanket under the knees is 6 cm high, because that adds about 2° to the slope.
   - For the same reason the block lies on its low side, 10 cm, and not on its medium one, 15 cm. Its long side points along the body, so that the hands pass beside it.
   - The back is as long as on hands and knees, for the "slight extension only" of the text. With more of a hollow, the belly of the model goes into its thighs. The knees are 32–34 cm apart, which leaves room for the belly too, and the player softens the fold of the hips, as in Knees-to-Chest.
   - The left hand walks in two steps and the right hand in one, so that one hand always carries weight. They walk back in the same way. A hand rises by 5 cm and passes the block on the outside.
   - The modification is the text's first one. A firm cushion, 70 × 50 cm and 12 cm high, carries the hands, the forearms, and the forehead, and the hands walk only 19–20 cm. The trunk slopes down by 16°, and the neck bends by 5°. On a round bolster the hands would be on the floor and the forearms on a slope, so the note asks for a bolster or folded blankets that are wide and deep enough. The second modification is Child's Pose, which has its own clip.
   - In the wrong form the belly is 2.2 cm lower. That pushes the head forward along the block, so the hips go back by 1–1.5 cm and the forehead moves by about as much.
   - `npm run check:clips` now knows forearms that rest, and hands that walk: one hand at a time, and clearly above the floor or the cushion.

## For developers

- `npm run review` shows the site with the drafts, each with its review status.
- `npm run review:build` builds that site in `dist-review/`, for a private preview. Never deploy it as the site.
- `npm run review:render` draws the pictures: sheets of every clip in `review/sheets/`, the posters, keyframes, and other
  stills in `review/poses/`, the list [SIGNOFF.md](SIGNOFF.md), and `pictures.json`, which says from what each picture was drawn. It takes about a minute, and the same clips give the same pictures. Name the poses that
  changed to draw only them: `npm run review:render -- childs-pose`.
- `npm run review:pages` takes a picture of every form of every draft on the real page and of both sides of its Study card, on
  both bodies, at desktop and phone size. It also shows the states that pass quickly: loading, slow loading, no WebGL, a file that
  does not load, and WebGL that stops; and the site that learners get, where a pose has no clip yet. It uses only the drafts in
  this repository and needs no secret. The pictures go to `review/renders/pages/`, which Git ignores. Start with `overview-*.png`:
  one for each pose and size, and `overview-state-*` for the states. Name poses to take only theirs, or add `--states`.
- `npm run check:clips` checks every clip. [docs/ASSET-PIPELINE.md](../docs/ASSET-PIPELINE.md) says how to make one.

An approved clip needs its own pictures for people who prefer less motion: poster, thumbnail, and one still for each keyframe, or the
`stillUrl` of a modification or wrong form. The placeholder does not count.

To publish an approved clip, move its files to `public/` and set `animationStatus` to `approved`, with `reviewedBy` (`Claude`) and
`contentHash` (SHA-256 of the file). Then run `npm run build`: it prints the `reviewHash` to set, and the `stillsReviewHash` of new pictures, which also need `stillsReviewedBy`.
Every clip, body, and wrong form has its own approval. When its file, text, muscles, props, note, pictures, or equipment
change, the build fails until Claude has reviewed the change and the record has the new hash. Only a changed poster, thumbnail, or keyframe still does
not stop the build: the site shows the placeholder instead. A change of the correct form also
ends the approval of its wrong forms and pictures.
31. **Thread the Needle:** the right arm goes below the left one with the palm up, and the right shoulder and the side of the head rest at a height of 15 cm. The other side is mirrored.
   - Two folded blankets stand for the one cushion of the text. In hands and knees no cushion has room for both the shoulder and the head, because the hands and thumbs are there. One blanket lies behind the hands for the shoulder, and one between the fingertips for the head. The note says so, and also that the shoulder blanket moves for the other side.
   - The middle of the shoulder and that of the head rest 5 cm or more from every edge of their blankets.
   - The left hand first steps out, by 6 cm (male) and 10 cm (female), and 9 cm ahead. It stays there as the support, which the text allows. Without that step, the head comes down on the hand. The note tells the reader to do it first.
   - The upper back turns 42° from the pelvis, and the pelvis turns 12° the other way. So the line across the chest is at 50° from level, and the left shoulder is not above the right one. A first version turned 66° at a support of 10 cm, which is not the "gentle rotation" of the text.
   - The hips stay over the knees, within 3.5 cm. The neck bends 9° from the line of the chest.
   - The chest turns and sinks before the arm goes below it, and the hand glides above the floor, 7–14 cm up, until its back lands together with the shoulder. The way out takes as long as the way in, 7 s without the pause on hands and knees, and the chest turns by 27° per second at most.
   - The supporting elbow is never straighter than 168°, and its wrist bends back by 84° at most, as on hands and knees.
   - The modification is the text's second one: the shoulder joint stays 31–33 cm up, the upper back turns 25°, and the head rests on nothing. Its own note says to keep both up.
   - In the wrong form the upper 3.5 cm of both blankets are gone, and the head and the shoulder sink by 3–5 cm. So 11.5 cm of support is left, as the text asks for a thinner cushion. The neck bends 12° (male) and 18° (female).
   - `npm run check:clips` now knows a shoulder that rests (`upperL`, `upperR`). It also measures an upper arm in the chest at every point, and refuses a trunk or head that jumps in one frame. 19 older clips have a few points of an upper arm deeper in the fold of the armpit than the limit, where no view shows them. `ARM_IN_TRUNK` in [motion.ts](../src/content/motion.ts) lists them by name.
32. **Cobra Pose (Low):** the figure lies on the tops of its feet, its thighs, its pelvis, its belly and chest, and its forehead. The chest rises on an inhale, and the thighs, the pelvis, the feet, and the hands stay where they are in every frame.
   - The trunk gets 16° steeper, and the text says 15–20°. The line from the hips to the neck starts at 11–13° already, because the chest is thicker than the hips, so it ends at 27–30°.
   - The top of the chest rises by 12–13 cm, and the text asks for 10–15 cm. The head rises by 26 cm, because it is farther from the hips and the neck comes back into line with the spine. Both cannot rise by 10–15 cm with a neck in line.
   - The elbows are at 94–96° (female) and 86–88° (male), and the text asks for about 90–120°. Hands farther back would open them more, but then the wrists bend back by more than 85° while the chest is down. They are at 84° at most. The elbows point back, and there are 7–10 cm between them and the trunk.
   - The forehead starts and ends on a folded blanket of 8 cm, which the text allows. The neck bends by 25–26° there, and by about 40° on the bare mat. On a higher blanket the face lies flat, with the nose on it. The blanket ends 2–3 cm above the nose, and a note next to the pose says to keep the nose and mouth free. The note is not Wanda's text.
   - In the hold the neck is in line with the spine, and the gaze meets the mat about 30 cm ahead of the face.
   - On the way out the chest comes down first and then the forehead, as the text says.
   - The kneecaps are about 1 cm (female) and 3 cm (male) above the mat, because the thighs and the tops of the feet carry the straight legs.
   - The modification is the text's first one: the top of the chest rises by 4.6–5.1 cm. The second one is Sphinx Pose, which will have its own clip.
   - In the wrong form the chest is 2.8–5.4 cm higher, from its lower edge to its top, and the elbows are 20–23° straighter, at 106–119°. A higher chest alone hardly straightens them, because the shoulders also move back. So the shoulders go up to the ears by 5 cm too, against her cue "Keep shoulders down".
   - `npm run check:clips` now knows a figure that lies face down, and a prop that carries the body only before and after the hold (`around`).
33. **Bridge Pose (Low):** the feet, the arms, the upper back, and the back of the head stay on the mat, and the pelvis lifts between them.
   - The lowest skin of the pelvis comes up by 12.5 cm, and the text asks for 10–15 cm. In the modification it comes up by 7 cm, and the text asks for 5–10 cm.
   - The text asked for knees bent about 90–100° at the start, with the heels 20–30 cm from the hips. Both do not go together: with the heels at 20 cm the knees are at about 48°, and at 90° the knees could not be above the ankles in the hold. So the angle left the text, and the distance and "knees directly above ankles" stayed. This is not safety wording.
   - In the hold the knees are 2–3 cm short of the ankles, and 6–7 cm in the modification, because lower hips take the knees back.
   - The neck bends by 14–17° in the hold, because the chest slopes up from the shoulders. In the modification it bends by 0–7°. The face looks straight up, within 4°. At the start and the end the head is tipped back by 21–23° (male) and 14–15° (female) and rests, with the hips down.
   - The man has a folded blanket of 6.5 cm below his head, and the woman has none, because his back is thicker than his skull. The text has no blanket in this pose. A note next to his pose says so and that it may be left out. The note is not Wanda's text.
   - On the way down the back is rounder, so that it comes to the mat from the top to the sacrum, as the text says. It takes 4.8 s and not 4 s, because the skin of the back slid on the mat at 4 s.
   - The modification is the text's first one. The supported bridge with a block has no clip.
   - In the first wrong form the head turns by 14° on the same support, and the text says about 15°. In the second one the knees go outward by 3.5 cm, and the feet stay.
34. **Sphinx Pose:** the start and the end are those of Cobra, with the forearms on the floor beside the chest. Then the forearms step in under the shoulders, the left one first, while the other one carries and the chest comes up.
   - The trunk gets 20–21° steeper, and the text says 20–25°. The line from the hips to the neck ends at 32–34° above the floor, because it starts at 12–13°. The elbows are 5–6 cm in front of the shoulders and bent by 101° (female) and 106° (male). More height does not go with that: then the upper arms are too short to reach the floor.
   - The shoulders press away from the ears and toward the mat, by 1–2 cm and 1.5–3.7 cm. That gives the last 3° of height.
   - The elbow of a forearm that stands moves over the floor while the chest moves, by up to 9 cm, because the upper arm is as long as before. The hand stays. In the hold nothing moves but the chest and the head, which breathe.
   - The gaze meets the mat 64–68 cm ahead of the face, and the text says about 60 cm. The neck bends back by 0–6°.
   - The forehead starts and ends on a folded blanket of 8 cm, as in Cobra, with the same note. The blanket is 18 cm wide here, so that the hands have room beside it. The neck bends by 25–26° there.
   - The modification is the text's first one: the elbows are 12 cm in front of the shoulders, and the trunk gets 15–16° steeper. The second one, a blanket under the elbows or the hips, has no clip.
   - In the wrong form the shoulders come 3 cm nearer to the ears. The chest is less than 1 cm lower, and the forearms stay. The shoulders also round forward by 2.6 cm, or the elbows would leave the floor.
   - `npm run check:clips` now wants both forearms on the floor in the hold, and lets them slide only on the way in and out.
35. **Seated Forward Fold:** the first pose with a strap. The clips use a new body, `palm-hold-spine-hips`, whose hands are closed loosely around it. Its other skin at rest is that of `palm`.
   - The strap goes from one fist around both soles to the other fist, 12–13 cm above the floor, and its ends hang over the backs of the hands. Each piece between a hand and a foot is 51–53 cm long. It hangs in a curve at the start, and nearly to the floor in the hold: there the hands are 17–18 cm closer to the feet than the strap lets them be.
   - The torso is 55° above horizontal in the hold, and the back is 5–6° rounder than a straight one. The head stays higher than the heart. The face looks 39–40° down, and the feet are 43–47° below it.
   - The elbows bend from 145–153° at the start to 73° in the hold, because the chest comes to the hands. The hands go forward by 12–13 cm, and no arm rests on a leg.
   - The modification is the text's first one: the blanket is 10 cm high, the knees are bent to 134°, and the torso stays 60° above horizontal. Its strap is 2 cm shorter. The second modification is the strap, which every form has.
   - In the first wrong form the elbows are 13° farther back, the fold is 2° deeper, and the strap keeps 4–6 mm of its slack, so it hangs by about 2 cm. What the hands gather hangs over the fists.
   - In the second wrong form the back is 14° rounder. The pelvis tips 4° less, so that the torso ends only 4° lower, and the hips stay in place.
   - `npm run check:clips` now checks a strap in every frame: see [docs/ASSET-PIPELINE.md](../docs/ASSET-PIPELINE.md).