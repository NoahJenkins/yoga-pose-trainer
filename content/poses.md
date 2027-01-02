# Yoga Pose Trainer: v1 Content and Safety Spec

Prepared by Wanda (Health & Fitness), December 30, 2026. Educational content only.

## 1. Safety disclaimer (show to users)

> This website is for education only and does not provide medical advice. Talk to your doctor before starting yoga if you have a heart condition, high or low blood pressure, an eye condition such as glaucoma or a retinal problem, a spine or joint problem, a recent surgery or injury, or if you are pregnant.
>
> Stop and rest if you feel pain, dizziness, chest pain or pressure, shortness of breath, or a racing or irregular heartbeat. Seek emergency help for severe or persistent symptoms.
>
> Never force a pose. A gentle stretch is okay; sharp, pinching, or joint pain is a signal to ease out. Breathe continuously and comfortably throughout your practice.

Show this disclaimer before the first practice and keep it accessible from every pose card and animation.

## 2. Site-wide safety rules

- **Breathing:** Breathe continuously through the nose if comfortable; breathe through the mouth if needed. Do not include breath retention (kumbhaka) or forceful breathing (kapalabhati, bhastrika) in beginner content. A pose "hold" means maintaining the body position while breathing continuously.
- **Excluded poses:** No full inversions (headstand, shoulderstand, plow, handstand, forearm stand) and no full wheel. Do not add these as optional or harder variations.
- **Head below heart:** Keep these poses short and gentle. Show the conservative beginner version by default; hold for about 3 breaths or less for people with relevant concerns, and offer an upright or supported alternative. Display a heart/blood-pressure caution badge, with additional wording for glaucoma and retinal conditions.
- **Arms overhead:** Display a heart/blood-pressure caution on every pose with an arms-overhead option. Offer hands at the chest or hips, and show that alternative by default where appropriate.
- **No hot yoga:** Present all content as gentle practice at a comfortable room temperature.
- **Transitions:** Move slowly and under control. Rise especially slowly from forward folds and from lying down. Use at least 4–6 seconds to come upright from a folded position.
- **Pregnancy:** Show pregnancy badges. Avoid prone poses, deep twists, deep backbends, and prolonged lying flat on the back, particularly later in pregnancy. Use supported positions, widen the legs to make room, and finish resting on the side. Follow the pregnant user's clinician's advice.
- **Other conditions:** Osteoporosis, recent joint replacement, and recent abdominal, back, or eye surgery need individual medical guidance. Do not present any modification as medical clearance.
- **Props and environment:** Use a nonslip mat, a clear space, and stable chairs that do not roll. Step between poses; do not jump.
- **Effort:** Avoid maximal effort and straining. Shorten or end any pose if breathing becomes strained.
- **Symmetry:** Practice both sides of one-sided poses for similar durations. A flow may instead use separate entries for right and left.

### Caution flag vocabulary

| Flag | Meaning / badge |
| --- | --- |
| head-below-heart | Heart and blood-pressure caution; also caution for glaucoma and retinal conditions. Keep short and rise slowly. |
| arms-overhead | Heart and blood-pressure caution for the arms-overhead option. Alternative: hands at chest or hips. |
| mild-inversion | Hips or legs are raised above the heart. Caution for heart conditions, blood-pressure conditions, glaucoma, and retinal conditions. |
| prone-pregnancy | Lying on the stomach; avoid during pregnancy. |
| supine-pregnancy | Lying on the back; limit duration during pregnancy and use an incline or side-lying rest as advised. |
| pregnancy-modify | Other pregnancy modification required; see contraindications. |
| knee-load | Check knee comfort and use padding or support. |
| wrist-load | Weight through the hands or wrists. |
| shoulder-load | Shoulder positioning or loading deserves attention. |
| hip-load | Hip rotation or opening; do not force. |
| backbend | Gentle spinal extension; caution with back or neck problems. |
| twist | Spinal rotation; use a small range, especially during pregnancy. |
| balance | Single-leg or less stable position; use support if needed. |

Flags cover both the default animation and any alternatives displayed by that pose card. Where a flag applies only to an optional variation, the pose text identifies that option. The transition generator treats every pose tagged head-below-heart as head-below-heart, even when a user selects a higher modification, to keep generation conservative.

## Animation floor-contact notes

Check both male and female bodies throughout entry, hold, and exit, including correct-form, wrong-form, and modified clips. Supporting body parts should meet the mat or prop surface without floating, sinking into it, or intersecting another body part. Where a prop supports the body, contact the prop rather than passing through it to the floor. Use the body's actual base position when a pose has two categories.

| Category / base position | Body parts that must touch the floor or mat |
| --- | --- |
| Standing and standing forward folds | Both feet: heels and balls of the feet, with the soles as flat as the pose allows. Hands also contact the floor in downward-facing dog; in other folds, hands contact blocks or a chair when used. |
| Balance | The whole supporting foot stays on the floor. The raised foot contacts the standing leg; in the kickstand modification, the raised foot's toes also touch the floor. |
| Kneeling | Both knees and usually the shins, plus palms in tabletop and Cat–Cow. Child's Pose: shins and knees, with forehead on a block. Puppy Pose: knees, shins, and forearms. Thread the Needle: knees, shins, the threaded arm, and supported shoulder. Low Lunge: the front foot and padded back knee and shin. |
| Prone and prone backbends | Pelvis, legs, and tops of the feet at the start. Cobra: hands also touch the floor, and pelvis stays down. Sphinx: forearms and palms. Locust: legs lift slightly during the hold. |
| Seated and hip-openers | Sitting bones on the floor, or on a folded blanket or cushion; legs and feet rest on the floor or supporting props as described. Reclined hip-openers use the supine contacts. Supported Garland Pose uses both feet and a chair. |
| Twists | Seated twist: sitting bones and crossed legs. Supine twist: back, shoulders, head, and arms, with knees on a bolster. Thread the Needle uses kneeling contacts. |
| Supine | Back of the head, upper back, and pelvis or sacrum, plus arms and supporting feet or legs as described. In Bridge Pose, the pelvis lifts; upper back, shoulders, head, arms, and feet remain supported. |
| Rest | Child's Pose uses kneeling contacts. Reclined resting poses use supine contacts or side-lying contacts. Legs Up the Wall: back, pelvis, head, and arms rest on the floor, while the legs rest against the wall. |
| Backbends | Prone backbends use prone contacts; Bridge Pose uses supine contacts. |

**Missing toe joint:** The model cannot bend individual toes or separate the toes from the rest of the foot. Use the whole foot's ankle rotation to approximate foot positions, keeping the lowest part of the foot on the surface. Do not rotate the foot so far that it passes through the floor.

- **Downward-facing dog:** Tucking the toes normally happens before lifting into the pose. Rotate the whole foot gradually at the ankle as the knees lift, then place the balls of the rigid feet on the floor with the heels raised. Keep the entry slow. If the change looks like a pop, start the dog from a supported wall or chair version with flat feet. Add a text note: "Tuck your toes under before lifting your hips."
- **Low lunge:** The default clip keeps the top of the back foot on the mat, which is acceptable. Alternatively, raise the back heel slightly with the ball of the back foot touching the mat to suggest tucked toes. Do not force the rigid toes through the floor. Keep the front foot flat.
- **Tabletop, Cat–Cow, Child's Pose, Puppy Pose, and Thread the Needle:** Keep the tops of the feet on the mat by default. A slightly simplified flat foot position is acceptable if the ankles and knees look natural.
- **Chair Pose and Garland Pose:** Keep feet flat. For the Chair Pose wrong-form variant that shifts weight toward the toes, lift the heels only slightly; if the rigid foot cannot show this clearly, keep that mistake as text.
- **Tree Pose:** In the kickstand modification, let the side or front of the rigid foot touch the floor lightly rather than bending toes.
- **Staff Pose and seated forward folds:** Gentle ankle flexion of the whole foot is enough; the toes do not need to move separately.
- **Warrior poses, Triangle, and Extended Side Angle:** Keep both feet flat and pivot the whole foot at the ankle during entry; lift the foot briefly when changing its direction to avoid sliding.

## 3. Pose schema

Each pose has its own level-3 heading and the same fields:

| Field | Format |
| --- | --- |
| id | Unique kebab-case slug. |
| english_name | English display name. |
| sanskrit_name | Sanskrit in IAST diacritics. |
| sanskrit_ascii | Plain-ASCII transliteration without diacritics. |
| category | Primary category, optionally followed by a secondary category. Allowed: standing, balance, seated, kneeling, prone, supine, twist, hip-opener, backbend, forward-fold, rest. |
| difficulty | 1 = foundational; 2 = beginner with more balance, strength, or mobility; 3 = optional harder variation that remains gentle and safe. |
| cues | 3–5 short form cues. |
| common_mistakes | 2–4 common errors. |
| modifications | 1–2 beginner modifications. |
| contraindications | Conditions for which to avoid or modify the pose. |
| easier | 1–3 existing pose ids for a more supported or preparatory option. |
| harder | 1–3 existing pose ids for an optional progression. These are related suggestions, not necessarily automatic flow transitions. |
| keyframes | 3–5 numbered frames: entry, held pose, and exit. |
| caution_flags | Tags from the vocabulary above, or none. |
| muscles_working | Main muscles actively contracting or stabilizing in the default held pose; for Cat–Cow, across the movement. Use only the 22 muscle groups listed below. |
| muscles_stretched | Main muscles lengthened in the default pose, using the same 22 groups. |
| wrong_form_variants | 1–3 mild animated demonstrations of existing common mistakes, each with label, source_mistake, animation, and correction. |
| text_only_mistakes | Existing common mistakes to explain in text only. |
| summary | One-sentence description of the pose. |
| benefits | 2–3 conservative movement or learning benefits; not medical claims. |
| flashcard_key_info | Front: English and Sanskrit names. Back: 1–2 key cues and the main caution. |
| alt_text | 1–2 neutral sentences describing the held pose for screen readers. |

**Muscle highlights:** Distinguish working muscles from stretched muscles. By default, glow working muscles red and label them "Working muscles". Show stretched muscles only when the learner selects "Stretched muscles" or focuses a corresponding tag. If both are visible together, distinguish them with a different pattern or outline and a text legend, not color alone. Resting poses use "none (rest)" for working muscles and should not glow as working. "none (no primary stretch)" means the pose does not mainly stretch a particular muscle group. A muscle may appear in both lists when one side works and the other stretches, or when the movement alternates. The same pose on the opposite side uses a mirrored highlight.
- Allowed muscle groups: Glutes, Core, Quads, Hamstrings, Front Delts, Upper Back, Triceps, Traps, Biceps, Calves, Forearms, Lower Back, Chest, Lats, Adductors, Rear Delts, Side Delts, Hip Flexors, Obliques, Abductors, Tibialis, Neck.

**Wrong-form animations:** Default to correct form and apply each wrong-form variant separately. Transition slowly from the correct held pose, usually over 2–3 seconds, and keep breathing continuous. Highlight only the relevant area in wrong-form view, and always display "Don't do this — wrong form" with the correction so that a red highlight is not mistaken for a target muscle. Thumbnails and flash cards show correct form only. Content in this file describes proposed animations; it is not sign-off on generated clips.

**Playback:** The keyframes retain their original entry, hold, and exit. The TalktoFit viewer plays the entrance once, then continues the held pose with continuous breathing. Play the exit only as a separate, slow exit when leaving the pose; do not jump from the hold to another clip.

Animation conventions:
- Joint angles are approximate interior angles: 180° is fully straight; 90° is a right angle. Torso inclination is described relative to the floor unless stated otherwise.
- Each keyframe duration includes the movement into that keyframe and any time spent there. Use smooth ease-in and ease-out interpolation. The first keyframe is a brief settling period with continuous breathing.
- The final keyframe matches the first one exactly in body position, gaze, and props. Ease velocity to zero at both ends of the loop. Save separate mirrored versions for the left side of one-sided poses; default clips show the right side.
- Flash-card animation durations are shortened previews. A full practice may repeat a clip or extend the held pose while keeping continuous breathing. Extending holds does not override short-hold cautions.
- Foundational poses may link to a related seated, standing, or resting pose when no distinct easier pose exists.

Naming notes: Some modern yoga poses have more than one Sanskrit name, and spellings vary between schools.

- Tabletop: Bharmānāsana is a commonly used modern studio name; there is no single standardized Sanskrit name.
- Puppy Pose: Anāhatāsana is also called Uttana Shishosana in common studio usage.
- Cat–Cow: other names include Biḍālāsana for Cat and Cakravākāsana for the combined flow.
- Reclined Figure-Four is also called Supta Kapotāsana. It replaces floor Half Pigeon as the more supported beginner option.
- Seated Forward Fold and Head-to-Knee show shallow default folds, but both carry the head-below-heart flag because deeper versions lower the head below the heart.

**Status:** Complete v1. Pose count: 36.

### Mountain Pose

- **id**: `mountain-pose`
- **english_name**: Mountain Pose
- **sanskrit_name**: Tāḍāsana
- **sanskrit_ascii**: Tadasana
- **category**: standing
- **difficulty**: 1
- **cues**:
  - Stand with feet hip-width apart, toes pointing forward.
  - Spread your weight evenly across both feet.
  - Keep knees soft and stack ears, shoulders, hips, and ankles.
  - Relax shoulders and let arms hang by your sides.
  - Keep your chin level and look straight ahead.
- **common_mistakes**:
  - Locking the knees.
  - Arching the lower back and pushing the ribs forward.
  - Shrugging the shoulders.
- **modifications**:
  - Stand with your back close to a wall for alignment, or widen your feet for more stability.
  - Rest one hand on a stable chair if you feel unsteady.
- **contraindications**:
  - Avoid or modify if: you feel dizzy or unsteady; use support or sit in Easy Pose.
  - Avoid or modify if: you have low blood pressure; rise slowly from other poses before standing here.
- **easier**: `easy-pose`
- **harder**: `warrior-ii`, `tree-pose`, `chair-pose`
- **keyframes**:
  1. 2 s — Start: standing as in the base position, feet hip-width, knees nearly straight (about 175° interior angle), arms beside the body; weight evenly on both feet, gaze forward.
  2. 2 s — Entry (inhale): lengthen upward through the crown of the head by a few centimeters; pelvis neutral, shoulders settle down.
  3. 6 s — Pose (continuous breathing): hold the stacked alignment with arms hanging naturally, palms forward; knees remain softly bent.
  4. 2 s — Exit (exhale): relax the slight upward lift and return exactly to the starting standing position.
- **caution_flags**: none
- **muscles_working**: Core, Quads, Calves
- **muscles_stretched**: none (no primary stretch)
- **wrong_form_variants**:
  - label: Ribs pushed forward
    source_mistake: Arching the lower back and pushing the ribs forward.
    animation: Tilt the pelvis slightly forward and bring the chest and lower ribs about 2–3 cm forward; keep the feet planted.
    correction: Bring your ribs back over your pelvis and stand tall without arching.
  - label: Shoulders raised
    source_mistake: Shrugging the shoulders.
    animation: Raise both shoulders about 3 cm toward the ears while keeping the arms relaxed at the sides.
    correction: Let your shoulders settle down away from your ears.

- **text_only_mistakes**:
  - Locking the knees.
- **summary**: An upright standing pose that provides a starting point and a reset between standing poses.
- **benefits**:
  - Practices balanced, upright posture.
  - Provides a steady position between other standing poses.

- **flashcard_key_info**:
  - front: Mountain Pose — Tāḍāsana (Tadasana)
  - back:
    - Cue: Spread your weight evenly across both feet.
    - Cue: Keep knees soft and stack ears, shoulders, hips, and ankles.
    - Caution: Use a wall or chair if you feel unsteady.

- **alt_text**: A figure stands upright with feet hip-width apart, arms relaxed at the sides, and gaze forward.


### Child's Pose

- **id**: `childs-pose`
- **english_name**: Child's Pose
- **sanskrit_name**: Bālāsana
- **sanskrit_ascii**: Balasana
- **category**: rest, kneeling
- **difficulty**: 1
- **cues**:
  - Start on hands and knees, then move your hips back toward your heels.
  - Let your knees spread comfortably, hip-width or wider.
  - Rest your forehead on a block and relax your shoulders.
  - Reach your arms forward or rest them beside your body.
  - Come up slowly, leading with your chest.
- **common_mistakes**:
  - Forcing the hips down onto the heels.
  - Putting weight on the top of the head or neck.
  - Pushing through knee pain.
- **modifications**:
  - Place padding under the knees and a folded blanket between the hips and heels.
  - Rest the forehead and chest on a high block or bolster to keep the head higher; use wide knees during pregnancy.
- **contraindications**:
  - Avoid or modify if: you have knee, hip, or ankle pain; use padding or rest seated.
  - Avoid or modify if: you have a heart condition or high or low blood pressure, or glaucoma or a retinal condition; keep the head supported higher and rise slowly.
  - Avoid or modify if: you are pregnant; widen the knees or use a supported seated rest.
- **easier**: `tabletop`
- **harder**: `puppy-pose`, `cat-cow`
- **keyframes**:
  1. 2 s — Start: upright kneeling on both shins with a blanket under the knees; hips above knees, knees about 90°, torso vertical; weight on shins and tops of feet, gaze forward.
  2. 3 s — Entry: hinge forward and place both palms under the shoulders, reaching hands-and-knees; gaze down.
  3. 3 s — Entry (exhale): move hips backward toward the heels, leaving a small gap; chest angles about 20–30° above the floor; forehead rests on a medium block, arms extended forward; weight mainly on shins and hips.
  4. 8 s — Pose (continuous breathing): remain supported, back gently rounded, neck in line with the spine; gaze toward the mat.
  5. 5 s — Exit: press gently through the hands, return to hands-and-knees, then bring the torso upright and return to the starting kneeling position.
- **caution_flags**: `head-below-heart`, `knee-load`, `pregnancy-modify`
- **muscles_working**: none (rest)
- **muscles_stretched**: Lower Back, Lats, Glutes
- **wrong_form_variants**: none (no mistake is suitable for animation; keep all as text)
- **text_only_mistakes**:
  - Forcing the hips down onto the heels.
  - Putting weight on the top of the head or neck.
  - Pushing through knee pain.
- **summary**: A supported kneeling rest pose with the hips moved back toward the heels.
- **benefits**:
  - Gently stretches the back.
  - Offers a resting position after gentle backbends.

- **flashcard_key_info**:
  - front: Child's Pose — Bālāsana (Balasana)
  - back:
    - Cue: Let your knees spread comfortably, hip-width or wider.
    - Cue: Rest your forehead on a block and relax your shoulders.
    - Caution: Pad or skip if your knees hurt; rise slowly.

- **alt_text**: A figure kneels with hips moved back toward the heels, arms reaching forward, and forehead resting on a yoga block.


### Cat–Cow

- **id**: `cat-cow`
- **english_name**: Cat–Cow
- **sanskrit_name**: Mārjāryāsana–Bitilāsana
- **sanskrit_ascii**: Marjaryasana-Bitilasana
- **category**: kneeling
- **difficulty**: 1
- **cues**:
  - Place wrists under shoulders and knees under hips.
  - Inhale into a gentle Cow: tilt the tailbone up slightly and lift the chest.
  - Exhale into a gentle Cat: tuck the pelvis and round the back.
  - Let the head follow the spine without dropping or craning.
- **common_mistakes**:
  - Moving only the neck.
  - Overarching the lower back.
  - Locking the elbows or collapsing into the shoulders.
- **modifications**:
  - Pad the knees with a folded blanket.
  - For sensitive wrists, do the movement seated on a stable chair, hands resting on thighs.
- **contraindications**:
  - Avoid or modify if: you have wrist, knee, shoulder, neck, or spine pain; use a chair or a smaller range.
  - Avoid or modify if: you have a heart condition or high blood pressure; move slowly and breathe freely.
  - Avoid or modify if: you are pregnant; keep Cow gentle.
- **easier**: `tabletop`, `childs-pose`
- **harder**: `downward-facing-dog`
- **keyframes**:
  1. 2 s — Start: hands and knees; arms and thighs vertical, elbows about 175°, knees about 90°, back flat and parallel to the floor; weight shared evenly between hands, knees, and shins; gaze down.
  2. 4 s — Cow (inhale): tilt pelvis forward slightly; lower belly by about 3–5 cm; chest lifts; head follows with no more than about 15° of neck extension.
  3. 4 s — Cat (exhale): pass smoothly through neutral, tuck pelvis, and round the whole back upward; chin tucks slightly; gaze toward the knees.
  4. 2 s — Neutral (inhale): return through a smooth movement to the initial flat-back position.
- **caution_flags**: `wrist-load`, `knee-load`, `pregnancy-modify`
- **muscles_working**: Core, Lower Back, Front Delts, Upper Back
- **muscles_stretched**: Lower Back, Core, Hip Flexors
- **wrong_form_variants**:
  - label: Mostly the neck moves
    source_mistake: Moving only the neck.
    animation: During Cow, keep the pelvis and most of the back near neutral and lift the head only about 10°; do not extend the neck beyond this.
    correction: Start the movement at your pelvis and let your head follow your spine.
  - label: Sagging between shoulders
    source_mistake: Locking the elbows or collapsing into the shoulders.
    animation: Show in neutral tabletop or Cow: lower the chest about 2–3 cm between the shoulder blades while keeping elbows soft and hands and knees planted.
    correction: Press gently through your palms to support your chest with soft elbows.

- **text_only_mistakes**:
  - Overarching the lower back.
- **summary**: A slow hands-and-knees movement alternating gentle spinal rounding and extension.
- **benefits**:
  - Warms up the spine through a comfortable range.
  - Practices coordinating movement with breathing.

- **flashcard_key_info**:
  - front: Cat–Cow — Mārjāryāsana–Bitilāsana (Marjaryasana-Bitilasana)
  - back:
    - Cue: Inhale into a gentle Cow: tilt the tailbone up slightly and lift the chest.
    - Cue: Exhale into a gentle Cat: tuck the pelvis and round the back.
    - Caution: Keep the neck movement small; use a chair if your wrists or knees hurt.

- **alt_text**: A figure on hands and knees alternates between a gently rounded back and a mildly arched back, with wrists under shoulders and knees under hips.


### Downward-Facing Dog

- **id**: `downward-facing-dog`
- **english_name**: Downward-Facing Dog
- **sanskrit_name**: Adho Mukha Śvānāsana
- **sanskrit_ascii**: Adho Mukha Svanasana
- **category**: standing, forward-fold
- **difficulty**: 2
- **cues**:
  - From hands and knees, lift your hips up and back.
  - Keep your knees generously bent and your back long.
  - Press through spread fingers with soft elbows.
  - Let your head rest in line with your arms; heels need not touch the floor.
- **common_mistakes**:
  - Straightening the legs and rounding the back.
  - Dumping too much weight into the wrists.
  - Dropping quickly to the floor or rushing out of the pose.
- **modifications**:
  - Place both hands on a wall or a stable chair seat, keeping the head above the heart; use this version for heart, blood-pressure, or eye conditions.
  - Bend the knees more and keep the hold short.
- **contraindications**:
  - Avoid or modify if: you have a heart condition, high or low blood pressure, glaucoma, or a retinal condition; use the wall or chair version, or skip.
  - Avoid or modify if: you have wrist, shoulder, or hamstring pain.
  - Avoid or modify if: you are pregnant, especially later in pregnancy; prefer the wall version after consulting your clinician.
- **easier**: `puppy-pose`, `half-forward-fold`
- **harder**: `extended-side-angle`, `warrior-i`
- **keyframes**:
  1. 2 s — Start: hands and knees, wrists under shoulders, knees under hips, elbows and knees soft; gaze down.
  2. 2 s — Entry: tuck the toes under while keeping knees on the mat; continue breathing.
  3. 4 s — Entry (exhale): lift hips up and back; hips become the highest point, hip angle about 80–90°, knees about 140°, back long; weight shared by palms and feet, head between the arms, gaze toward the thighs.
  4. 8 s — Pose (continuous breathing): maintain the bent-knee inverted V with heels off the floor and no strain.
  5. 5 s — Exit (exhale): bend knees further and lower them gently to the mat, return shoulders over wrists, and untuck toes into the starting position.
- **caution_flags**: `head-below-heart`, `wrist-load`, `shoulder-load`, `pregnancy-modify`
- **muscles_working**: Front Delts, Triceps, Upper Back, Forearms, Core, Quads
- **muscles_stretched**: Hamstrings, Calves, Lower Back, Lats
- **wrong_form_variants**:
  - label: Legs too straight, back rounded
    source_mistake: Straightening the legs and rounding the back.
    animation: Straighten the knees from about 140° to about 165°, keeping them soft, and add a slight round to the upper and middle back of about 5–10°.
    correction: Bend your knees more and lengthen your back.
  - label: Weight shifted toward hands
    source_mistake: Dumping too much weight into the wrists.
    animation: Shift the shoulders about 4–5 cm forward beyond the wrists, keeping hands and feet planted and elbows soft.
    correction: Move your hips back and share your weight between your hands and feet.

- **text_only_mistakes**:
  - Dropping quickly to the floor or rushing out of the pose.
- **summary**: A bent-knee pose with the hands and feet on the floor and the hips lifted into an inverted V.
- **benefits**:
  - Stretches the backs of the legs and the back.
  - Uses the shoulders, arms, and trunk to support body weight.

- **flashcard_key_info**:
  - front: Downward-Facing Dog — Adho Mukha Śvānāsana (Adho Mukha Svanasana)
  - back:
    - Cue: Keep your knees generously bent and your back long.
    - Cue: Press through spread fingers with soft elbows.
    - Caution: Head below heart: keep this short, or use a wall if you have heart, blood-pressure, or eye concerns.

- **alt_text**: A figure forms an inverted V with hands and feet on the floor, hips raised, knees bent, and head hanging in line with the arms.


### Cobra Pose (Low)

- **id**: `cobra-pose`
- **english_name**: Cobra Pose (Low)
- **sanskrit_name**: Bhujaṅgāsana
- **sanskrit_ascii**: Bhujangasana
- **category**: backbend, prone
- **difficulty**: 1
- **cues**:
  - Lie on your stomach with legs extended and the tops of your feet down.
  - Place your hands beside your lower ribs, elbows close to your body.
  - Lift your chest only a few inches, keeping your hips on the mat.
  - Keep shoulders down and neck long, looking at the floor ahead.
- **common_mistakes**:
  - Pushing into straight arms.
  - Throwing the head back.
  - Pinching or compressing the lower back.
- **modifications**:
  - Keep the lift smaller, about 5 cm, and use very little pressure through the hands.
  - Use Sphinx Pose with forearms on the mat if that feels more comfortable.
- **contraindications**:
  - Avoid or modify if: you are pregnant; do not use prone poses.
  - Avoid or modify if: you have back or neck pain, or recent abdominal or back surgery.
  - Avoid or modify if: you have a heart condition or high blood pressure; keep the lift very low and never strain.
- **easier**: `sphinx-pose`
- **harder**: `locust-pose`
- **keyframes**:
  1. 2 s — Start: lying prone, legs extended hip-width, tops of feet on the mat, forehead resting on the mat or a folded blanket; hands beside lower ribs, elbows bent and close to the torso.
  2. 4 s — Entry (inhale): lift chest and head about 10–15 cm; torso rises about 15–20° from the floor; elbows remain bent near 90–120°; pelvis stays down.
  3. 6 s — Pose (continuous breathing): maintain a low, even curve spread through the back; neck continues the line of the spine, gaze to the mat about 30–60 cm ahead.
  4. 4 s — Exit (exhale): lower the chest and then the forehead slowly onto the mat, returning to the start.
- **caution_flags**: `prone-pregnancy`, `backbend`
- **muscles_working**: Lower Back, Upper Back, Rear Delts, Triceps
- **muscles_stretched**: Chest, Core
- **wrong_form_variants**:
  - label: Elbows too far straightened
    source_mistake: Pushing into straight arms.
    animation: Raise the chest only about 3–5 cm above the normal low Cobra height and straighten the elbows by about 20–30°, leaving them clearly bent.
    correction: Keep your elbows bent and lift your chest only a few inches.

- **text_only_mistakes**:
  - Throwing the head back.
  - Pinching or compressing the lower back.
- **summary**: A very low backbend performed while lying on the stomach.
- **benefits**:
  - Practices gentle backward movement of the spine.
  - Works the muscles that extend the upper back.

- **flashcard_key_info**:
  - front: Cobra Pose (Low) — Bhujaṅgāsana (Bhujangasana)
  - back:
    - Cue: Place your hands beside your lower ribs, elbows close to your body.
    - Cue: Lift your chest only a few inches, keeping your hips on the mat.
    - Caution: Avoid during pregnancy; keep the lift low.

- **alt_text**: A figure lies face down and lifts the chest slightly, with bent elbows close to the body and hips remaining on the floor.


### Warrior I

- **id**: `warrior-i`
- **english_name**: Warrior I
- **sanskrit_name**: Vīrabhadrāsana I
- **sanskrit_ascii**: Virabhadrasana I
- **category**: standing
- **difficulty**: 2
- **cues**:
  - Step one foot back into a comfortable, moderately short stance.
  - Angle the back foot about 45° and keep feet on separate tracks.
  - Bend the front knee over the front ankle.
  - Keep hips and chest facing forward as far as comfortable.
  - Start with hands at your hips.
- **common_mistakes**:
  - Letting the front knee collapse inward or travel far past the toes.
  - Forcing the hips fully square.
  - Arching the back when raising the arms.
- **modifications**:
  - Shorten the stance and use a shallower front-knee bend; touch a wall or chair for balance.
  - Keep hands on hips or at the chest; raise arms only as an option.
- **contraindications**:
  - Avoid or modify if: you have knee, hip, ankle, or back pain; shorten the stance or skip.
  - Avoid or modify if: you have a heart condition or high blood pressure; keep hands at chest or hips and keep holds short.
  - Avoid or modify if: you are pregnant; widen the stance and avoid deep backbending.
- **easier**: `low-lunge`, `mountain-pose`
- **harder**: `warrior-ii`, `chair-pose`
- **keyframes**:
  1. 2 s — Start: Mountain Pose, feet hip-width, hands on hips, weight even, gaze forward.
  2. 4 s — Entry (exhale): step the left foot back about 80–100 cm and slightly to the left; left foot turns out about 45°; right foot points forward.
  3. 4 s — Entry: bend right knee to about 120° interior angle, knee directly above right ankle; left leg extends to about 170°; torso upright; weight shared between both feet.
  4. 8 s — Pose (continuous breathing): hold with hands on hips and gaze forward; optional overhead-arm version keeps palms facing each other and ribs down.
  5. 4 s — Exit (exhale): straighten the right knee slightly, lift the left foot, and step forward slowly to the starting Mountain Pose.
- **caution_flags**: `arms-overhead`, `knee-load`, `pregnancy-modify`
- **muscles_working**: Quads, Glutes, Abductors, Core
- **muscles_stretched**: Hip Flexors, Calves
- **wrong_form_variants**:
  - label: Front knee forward
    source_mistake: Letting the front knee collapse inward or travel far past the toes.
    animation: Move the front knee and shin about 3–4 cm forward so the knee is just over or slightly past the toes; keep the heel down and knee tracking over the middle toes. Do not combine this with inward knee collapse.
    correction: Shift your hips back slightly so your front knee stacks over your ankle.
  - label: Hips turned farther forward
    source_mistake: Forcing the hips fully square.
    animation: Rotate the pelvis about 10° more toward the front foot while both feet remain planted and the back foot stays at its normal angle.
    correction: Turn your hips only as far forward as feels comfortable.
  - label: Ribs flaring
    source_mistake: Arching the back when raising the arms.
    animation: In an optional version with the arms raised about 45° forward and upward, tip the pelvis forward so the ribs move about 2–3 cm forward; do not increase the lower-back arch further.
    correction: Lower your ribs and keep your hands on your hips if needed.

- **text_only_mistakes**: none
- **summary**: A standing lunge with the torso facing forward and the hands resting on the hips.
- **benefits**:
  - Strengthens the legs.
  - Gently stretches the front of the back hip.

- **flashcard_key_info**:
  - front: Warrior I — Vīrabhadrāsana I (Virabhadrasana I)
  - back:
    - Cue: Angle the back foot about 45° and keep feet on separate tracks.
    - Cue: Bend the front knee over the front ankle.
    - Caution: Keep hands on your hips if raising your arms is unsuitable for your heart or blood pressure.

- **alt_text**: A figure stands with the right knee bent over the right ankle and the left leg extended behind, torso upright and hands on hips.


### Warrior II

- **id**: `warrior-ii`
- **english_name**: Warrior II
- **sanskrit_name**: Vīrabhadrāsana II
- **sanskrit_ascii**: Virabhadrasana II
- **category**: standing
- **difficulty**: 1
- **cues**:
  - Take a wide stance with your front foot forward and back foot turned out about 90°.
  - Bend your front knee over your ankle, tracking toward the middle toes.
  - Open your hips and chest toward the long side of the mat.
  - Extend your arms to the sides at a comfortable height.
  - Keep your torso upright over your pelvis.
- **common_mistakes**:
  - Letting the front knee fall inward.
  - Leaning the torso over the front thigh.
  - Shrugging or locking the elbows.
- **modifications**:
  - Use a shorter stance and a shallower bend, or rest the lower hand on a chair.
  - Rest both hands on your hips between breaths or for the whole pose.
- **contraindications**:
  - Avoid or modify if: you have knee, hip, or shoulder pain.
  - Avoid or modify if: you have a heart condition or high blood pressure; keep the pose shallow and short, and lower the arms to your hips if needed.
- **easier**: `mountain-pose`
- **harder**: `triangle-pose`, `extended-side-angle`
- **keyframes**:
  1. 2 s — Start: Mountain Pose, arms by sides, weight even, gaze forward.
  2. 4 s — Entry: turn the body to open toward the long side of the mat; step right foot forward and left foot back to a stance about 90–110 cm wide; right toes point forward along the mat, left foot is roughly perpendicular.
  3. 4 s — Entry (inhale): bend right knee to about 120°, directly over right ankle; left knee remains softly straight; raise both arms sideways to shoulder height with elbows slightly bent.
  4. 8 s — Pose (continuous breathing): hold torso vertical over pelvis, weight on both feet, gaze gently over the right hand.
  5. 4 s — Exit (exhale): lower arms, straighten the right knee partially, and step feet back together to the starting position.
- **caution_flags**: `knee-load`, `shoulder-load`
- **muscles_working**: Quads, Glutes, Adductors, Abductors, Core, Side Delts
- **muscles_stretched**: Adductors, Hip Flexors
- **wrong_form_variants**:
  - label: Front knee slightly inward
    source_mistake: Letting the front knee fall inward.
    animation: Move the front knee about 2–3 cm inward from the line of the middle toes; keep the existing shallow bend and the foot flat.
    correction: Track your front knee toward your middle toes.
  - label: Torso leaning forward
    source_mistake: Leaning the torso over the front thigh.
    animation: Tilt the torso about 10° toward the front thigh, keeping the front knee aligned.
    correction: Stack your torso above your pelvis.
  - label: Shoulders shrugged
    source_mistake: Shrugging or locking the elbows.
    animation: Raise both shoulders about 3 cm while keeping the arms at shoulder height and elbows soft.
    correction: Relax your shoulders down and keep your elbows soft.

- **text_only_mistakes**: none
- **summary**: A wide standing pose with the chest open to the side and the arms extended.
- **benefits**:
  - Strengthens the thighs and hips.
  - Practices holding a stable, upright stance.

- **flashcard_key_info**:
  - front: Warrior II — Vīrabhadrāsana II (Virabhadrasana II)
  - back:
    - Cue: Bend your front knee over your ankle, tracking toward the middle toes.
    - Cue: Open your hips and chest toward the long side of the mat.
    - Caution: Keep your front knee aligned over your ankle and shorten the hold if you tire.

- **alt_text**: A figure stands in a wide stance with the right knee bent, torso upright and open to the side, and both arms extended sideways.


### Extended Triangle Pose

- **id**: `triangle-pose`
- **english_name**: Extended Triangle Pose
- **sanskrit_name**: Utthita Trikoṇāsana
- **sanskrit_ascii**: Utthita Trikonasana
- **category**: standing
- **difficulty**: 2
- **cues**:
  - Start in a wide stance with one foot pointing toward the front of the mat.
  - Keep both legs long with soft knees.
  - Reach forward over the front leg, then tilt from the hip.
  - Rest your lower hand on a chair seat, a block, or your shin.
  - Look forward or down if looking up strains your neck.
- **common_mistakes**:
  - Locking the front knee.
  - Rounding the spine and collapsing toward the floor.
  - Holding the breath while balancing.
- **modifications**:
  - Put the lower hand on a block on a chair seat so the torso stays higher.
  - Put the upper hand on your hip instead of raising it.
- **contraindications**:
  - Avoid or modify if: you have a heart condition, high or low blood pressure, glaucoma, or a retinal condition; use a high support, keep the upper hand on the hip, and rise slowly.
  - Avoid or modify if: you have hip, hamstring, back, or neck pain.
- **easier**: `warrior-ii`, `mountain-pose`
- **harder**: `extended-side-angle`
- **keyframes**:
  1. 2 s — Start: wide Warrior II-style stance with both legs nearly straight (about 170–175°), right foot forward, left foot turned out; arms lowered to hips; gaze forward.
  2. 3 s — Entry (inhale): reach the right hand forward over the right leg; left hand stays on hip.
  3. 4 s — Entry (exhale): hinge at the hips and tilt the torso toward the right to about 35–45° above horizontal; place right hand on the seat of a chair beside the right shin; weight on both feet.
  4. 8 s — Pose (continuous breathing): hold with a long spine; left hand remains on the hip, chest opens partly upward; gaze forward to the side of the mat. Optional version extends the left arm vertically.
  5. 5 s — Exit: press through both feet, reach forward, and return the torso slowly to upright; return hands to hips in the starting stance.
- **caution_flags**: `arms-overhead`
- **muscles_working**: Quads, Glutes, Abductors, Obliques, Core
- **muscles_stretched**: Hamstrings, Adductors, Obliques
- **wrong_form_variants**:
  - label: Chest leaning down
    source_mistake: Rounding the spine and collapsing toward the floor.
    animation: Rotate the chest about 10–15° toward the floor and slightly round the upper back, while the lower hand stays on the chair seat.
    correction: Lengthen both sides of your waist and use a higher support if needed.

- **text_only_mistakes**:
  - Locking the front knee.
  - Holding the breath while balancing.
- **summary**: A supported standing pose in which the torso tilts sideways over one long leg.
- **benefits**:
  - Stretches the side of the body and the backs or insides of the legs.
  - Practices stability through the legs and trunk.

- **flashcard_key_info**:
  - front: Extended Triangle Pose — Utthita Trikoṇāsana (Utthita Trikonasana)
  - back:
    - Cue: Keep both legs long with soft knees.
    - Cue: Reach forward over the front leg, then tilt from the hip.
    - Caution: Use a high support and rise slowly if you have heart, blood-pressure, or balance concerns.

- **alt_text**: A figure in a wide stance tilts sideways to the right, resting the right hand on the seat of a chair with the left hand on the hip.


### Standing Forward Fold

- **id**: `standing-forward-fold`
- **english_name**: Standing Forward Fold
- **sanskrit_name**: Uttānāsana
- **sanskrit_ascii**: Uttanasana
- **category**: forward-fold, standing
- **difficulty**: 1
- **cues**:
  - Stand with feet hip-width apart and bend your knees.
  - Push your hips back and hinge forward with a long back.
  - Rest your hands on blocks or your shins.
  - Let your head and neck relax in line with your spine.
  - Bend your knees and rise slowly through a halfway position.
- **common_mistakes**:
  - Forcing straight legs to reach the floor.
  - Bouncing to deepen the stretch.
  - Standing up quickly.
- **modifications**:
  - Place hands on a chair seat and stop when the torso is near 45° or parallel to the floor.
  - Bend the knees more and shorten the hold.
- **contraindications**:
  - Avoid or modify if: you have a heart condition, high or low blood pressure, glaucoma, or a retinal condition; use the supported higher version or skip.
  - Avoid or modify if: you have a back or disc problem or a hamstring injury.
  - Avoid or modify if: you are pregnant or have osteoporosis; use a shallow, supported hip hinge only if your clinician agrees.
- **easier**: `half-forward-fold`
- **harder**: `wide-legged-forward-fold`
- **keyframes**:
  1. 2 s — Start: Mountain Pose, feet hip-width, blocks placed beside the feet; arms by sides, gaze forward.
  2. 4 s — Entry (exhale): bend knees to about 150° and hinge at the hips, sending hips back; torso reaches about 45° to horizontal, hands on thighs, back long.
  3. 4 s — Entry (exhale): continue folding to bring hands onto medium blocks; torso angles about 20–30° below horizontal; knees remain about 140–150°; weight across both feet.
  4. 8 s — Pose (continuous breathing): hold without bouncing; neck relaxes in line with spine, gaze toward the legs.
  5. 6 s — Exit: place hands on thighs, hinge back to a flat-back halfway position (inhale), then continue slowly to the starting upright position.
- **caution_flags**: `head-below-heart`, `pregnancy-modify`
- **muscles_working**: Quads, Hamstrings, Lower Back
- **muscles_stretched**: Hamstrings, Calves, Lower Back
- **wrong_form_variants**:
  - label: Legs straightened
    source_mistake: Forcing straight legs to reach the floor.
    animation: Straighten the knees from about 140–150° to about 165–170° without locking, and round the upper back slightly; keep hands on the same blocks or adjust the torso only slightly.
    correction: Bend your knees and hinge from your hips.

- **text_only_mistakes**:
  - Bouncing to deepen the stretch.
  - Standing up quickly.
- **summary**: A bent-knee standing fold that starts by hinging at the hips.
- **benefits**:
  - Gently stretches the backs of the legs.
  - Practices bending from the hips with support.

- **flashcard_key_info**:
  - front: Standing Forward Fold — Uttānāsana (Uttanasana)
  - back:
    - Cue: Push your hips back and hinge forward with a long back.
    - Cue: Rest your hands on blocks or your shins.
    - Caution: Head below heart: keep this short and rise slowly.

- **alt_text**: A figure stands with bent knees and folds forward from the hips, resting both hands on yoga blocks.


### Bridge Pose (Low)

- **id**: `bridge-pose`
- **english_name**: Bridge Pose (Low)
- **sanskrit_name**: Setu Bandha Sarvāṅgāsana
- **sanskrit_ascii**: Setu Bandha Sarvangasana
- **category**: backbend, supine
- **difficulty**: 1
- **cues**:
  - Lie on your back with knees bent and feet flat, hip-width apart.
  - Keep your arms beside you and press evenly through your feet.
  - Lift your hips only a moderate height.
  - Keep your head still and your neck relaxed.
  - Lower down slowly, one part of the spine at a time.
- **common_mistakes**:
  - Turning the head while the hips are lifted.
  - Pushing the knees outward or letting them fall inward.
  - Overarching and feeling pressure in the neck.
- **modifications**:
  - Lift the hips only 5–10 cm.
  - Use a supported bridge with a block under the sacrum, setting it up and removing it slowly; skip the supported version if placing or removing the block is difficult.
- **contraindications**:
  - Avoid or modify if: you have neck or back pain, or hip or knee pain.
  - Avoid or modify if: you have a heart condition or high or low blood pressure; keep the lift low and short or skip.
  - Avoid or modify if: you are pregnant; avoid this backbend later in pregnancy and limit time lying flat on your back, following your clinician's advice.
- **easier**: `knees-to-chest`
- **harder**: `locust-pose`
- **keyframes**:
  1. 2 s — Start: lying supine, both knees bent about 90–100°, feet flat and hip-width, heels about 20–30 cm from hips; arms beside torso, palms down; gaze toward ceiling.
  2. 4 s — Entry (inhale): press through feet and lift pelvis about 10–15 cm from the mat; spine extends gently; knees stay directly above ankles.
  3. 6 s — Pose (continuous breathing): hold low bridge; weight on feet, upper back, and shoulders, with no added pressure on the neck; head stays centered.
  4. 4 s — Exit (exhale): lower the spine gradually from upper back to sacrum until the starting position is restored.
- **caution_flags**: `supine-pregnancy`, `backbend`, `mild-inversion`
- **muscles_working**: Glutes, Hamstrings, Core, Lower Back
- **muscles_stretched**: Hip Flexors, Core
- **wrong_form_variants**:
  - label: Head turned slightly
    source_mistake: Turning the head while the hips are lifted.
    animation: While the hips remain in the low bridge, rotate the head about 15° to one side; keep the back of the head supported.
    correction: Face the ceiling and keep your head still whenever your hips are lifted.
  - label: Knees slightly apart
    source_mistake: Pushing the knees outward or letting them fall inward.
    animation: Move both knees about 3–4 cm outward from above the ankles, keeping feet flat and hips at the same low height.
    correction: Keep your knees in line with your hips and above your ankles.

- **text_only_mistakes**:
  - Overarching and feeling pressure in the neck.
- **summary**: A low backbend in which the hips lift while lying on the back.
- **benefits**:
  - Strengthens the glutes and backs of the thighs.
  - Practices gentle extension of the hips and spine.

- **flashcard_key_info**:
  - front: Bridge Pose (Low) — Setu Bandha Sarvāṅgāsana (Setu Bandha Sarvangasana)
  - back:
    - Cue: Keep your arms beside you and press evenly through your feet.
    - Cue: Lift your hips only a moderate height.
    - Caution: Keep your head facing the ceiling while your hips are lifted.

- **alt_text**: A figure lies on its back with knees bent and feet flat, lifting the hips slightly while the arms rest beside the body.


### Easy Pose

- **id**: `easy-pose`
- **english_name**: Easy Pose
- **sanskrit_name**: Sukhāsana
- **sanskrit_ascii**: Sukhasana
- **category**: seated
- **difficulty**: 1
- **cues**:
  - Sit cross-legged on a folded blanket or cushion.
  - Let your hips sit slightly higher than your knees.
  - Lengthen your spine without stiffening.
  - Rest your hands on your thighs or knees.
  - Breathe naturally.
- **common_mistakes**:
  - Slumping and collapsing the chest.
  - Forcing the knees toward the floor.
  - Staying with the same leg in front every time.
- **modifications**:
  - Sit on a higher cushion and support the knees with blocks.
  - Sit upright on a stable chair with both feet flat on the floor.
- **contraindications**:
  - Avoid or modify if: you have knee, hip, or ankle pain; use a chair.
  - Avoid or modify if: you have back pain; sit with your back supported.
- **easier**: `savasana`
- **harder**: `staff-pose`, `bound-angle`, `seated-spinal-twist`
- **keyframes**:
  1. 2 s — Start: seated on a folded blanket, right shin crossed in front of left, knees bent comfortably outward; hands on thighs, spine gently relaxed; weight on sitting bones, gaze slightly downward.
  2. 3 s — Entry (inhale): lengthen the torso to vertical; ears stack over shoulders and hips; shoulders relax.
  3. 12 s — Pose (continuous breathing): maintain comfortable upright sitting with natural chest and abdominal breathing; gaze forward.
  4. 3 s — Exit (exhale): soften slightly back to the initial seated position without changing the legs.
- **caution_flags**: `knee-load`
- **muscles_working**: Core, Upper Back
- **muscles_stretched**: Adductors, Glutes
- **wrong_form_variants**:
  - label: Slightly slumped
    source_mistake: Slumping and collapsing the chest.
    animation: Tilt the pelvis backward and round the upper back about 10–15°, bringing the head slightly forward.
    correction: Sit on a higher cushion and lengthen through your spine.

- **text_only_mistakes**:
  - Forcing the knees toward the floor.
  - Staying with the same leg in front every time.
- **summary**: A comfortable cross-legged sitting position on a raised cushion.
- **benefits**:
  - Practices comfortable upright sitting.
  - Provides a stable position for noticing natural breathing.

- **flashcard_key_info**:
  - front: Easy Pose — Sukhāsana (Sukhasana)
  - back:
    - Cue: Let your hips sit slightly higher than your knees.
    - Cue: Lengthen your spine without stiffening.
    - Caution: Raise your seat or use a chair if your knees or hips are uncomfortable.

- **alt_text**: A figure sits upright and cross-legged on a folded blanket, with hands resting on the thighs.


### Corpse Pose

- **id**: `savasana`
- **english_name**: Corpse Pose
- **sanskrit_name**: Śavāsana
- **sanskrit_ascii**: Savasana
- **category**: rest, supine
- **difficulty**: 1
- **cues**:
  - Lie on your back with legs extended comfortably.
  - Rest your arms slightly away from your body, palms up.
  - Relax your jaw, shoulders, and whole body.
  - Let your breathing remain natural.
  - Roll to one side before getting up slowly.
- **common_mistakes**:
  - Holding unnecessary tension in the shoulders or face.
  - Sitting straight up quickly at the end.
  - Trying to control or deepen the breath.
- **modifications**:
  - Place a bolster under the knees and use a blanket for warmth; support the head with a small pillow if needed.
  - Rest on your left side with bent knees and a pillow between them, especially during pregnancy.
- **contraindications**:
  - Avoid or modify if: you are pregnant; use side-lying rest, particularly after the first trimester.
  - Avoid or modify if: lying flat causes breathlessness, reflux, or back discomfort; rest on an incline or on your side. Use side-lying rest if a heart condition makes lying flat uncomfortable.
- **easier**: `reclined-bound-angle`
- **harder**: `knees-to-chest`
- **keyframes**:
  1. 2 s — Start: lying supine with knees bent about 90°, feet flat, arms beside the body; head supported, gaze toward ceiling or eyes closed.
  2. 4 s — Entry (exhale): lower one leg at a time or slide both heels forward until legs are extended and relaxed; keep a slight softness in the knees unless comfortable fully extending.
  3. 12 s — Pose (natural continuous breathing): legs rest hip-width apart, feet fall slightly outward; arms about 20–30° from the torso, palms up; entire back supported by the mat.
  4. 5 s — Exit: bend both knees and slide feet back toward the hips; return to the starting supine position. After the final loop, roll to the side and push up slowly.
- **caution_flags**: `supine-pregnancy`
- **muscles_working**: none (rest)
- **muscles_stretched**: none (rest)
- **wrong_form_variants**:
  - label: Tense shoulders
    source_mistake: Holding unnecessary tension in the shoulders or face.
    animation: Raise both shoulders about 2–3 cm toward the ears while the character remains lying on the back.
    correction: Let your shoulders and face relax into the mat.

- **text_only_mistakes**:
  - Sitting straight up quickly at the end.
  - Trying to control or deepen the breath.
- **summary**: A final resting pose lying on the back or, if preferred, on the side.
- **benefits**:
  - Provides time to rest at the end of practice.
  - Allows natural, relaxed breathing.

- **flashcard_key_info**:
  - front: Corpse Pose — Śavāsana (Savasana)
  - back:
    - Cue: Rest your arms slightly away from your body, palms up.
    - Cue: Relax your jaw, shoulders, and whole body.
    - Caution: Rest on your side during pregnancy, and roll to your side before getting up.

- **alt_text**: A figure lies relaxed on its back with legs extended and arms slightly away from the body, palms facing upward.


### Tree Pose

- **id**: `tree-pose`
- **english_name**: Tree Pose
- **sanskrit_name**: Vṛkṣāsana
- **sanskrit_ascii**: Vrksasana
- **category**: balance, standing
- **difficulty**: 1
- **cues**:
  - Stand tall and shift your weight onto one foot.
  - Place the other foot on your ankle, calf, or inner thigh, never on the knee.
  - Fix your gaze on a steady point.
  - Keep your standing knee soft and your pelvis level.
  - Bring your hands to your chest.
- **common_mistakes**:
  - Pressing the raised foot directly against the knee.
  - Locking the standing knee.
  - Pushing one hip out to the side.
- **modifications**:
  - Keep the toes of the raised leg on the floor as a kickstand and touch a wall or chair.
  - Keep hands at the chest or hips; arms overhead are optional.
- **contraindications**:
  - Avoid or modify if: you have balance problems, dizziness, or a knee, hip, or ankle injury; use a wall.
  - Avoid or modify if: you have a heart condition or high blood pressure; keep hands at the chest.
  - Avoid or modify if: you are pregnant; use wall support throughout.
- **easier**: `mountain-pose`
- **harder**: `chair-pose`
- **keyframes**:
  1. 2 s — Start: Mountain Pose, hands at chest in prayer position, weight even, gaze forward at a fixed point.
  2. 3 s — Entry (exhale): shift weight onto the left foot with left knee about 175°; lift the right heel while right toes remain on the floor beside the left ankle.
  3. 3 s — Entry: place the right sole against the left inner calf, below the knee; right knee points outward to the right at about 45–80° from forward.
  4. 8 s — Pose (continuous breathing): hold with pelvis level, torso upright, hands at chest, gaze fixed forward.
  5. 4 s — Exit: lower the right toes to the floor and return the right foot beside the left, matching the start.
- **caution_flags**: `arms-overhead`, `balance`, `pregnancy-modify`
- **muscles_working**: Glutes, Abductors, Quads, Calves, Core, Tibialis
- **muscles_stretched**: Adductors, Glutes
- **wrong_form_variants**:
  - label: Hip pushed sideways
    source_mistake: Pushing one hip out to the side.
    animation: Shift the pelvis of the raised-leg side about 3–4 cm sideways while keeping the standing foot planted.
    correction: Keep your hips level and your weight centered over the standing foot.

- **text_only_mistakes**:
  - Pressing the raised foot directly against the knee.
  - Locking the standing knee.
- **summary**: A single-leg standing balance with the other foot resting against the inner leg.
- **benefits**:
  - Practices balance and steadiness.
  - Uses the supporting foot, leg, and hip muscles for stability.

- **flashcard_key_info**:
  - front: Tree Pose — Vṛkṣāsana (Vrksasana)
  - back:
    - Cue: Place the other foot on your ankle, calf, or inner thigh, never on the knee.
    - Cue: Fix your gaze on a steady point.
    - Caution: Never press your foot against your knee; use a wall for balance.

- **alt_text**: A figure balances on the left leg with the right foot resting on the left inner calf and both palms together at the chest.


### Tabletop Pose

- **id**: `tabletop`
- **english_name**: Tabletop Pose
- **sanskrit_name**: Bharmānāsana
- **sanskrit_ascii**: Bharmanasana
- **category**: kneeling
- **difficulty**: 1
- **cues**:
  - Place your wrists directly under your shoulders and spread your fingers.
  - Place your knees directly under your hips.
  - Keep your back flat and your neck in line with your spine.
  - Keep your elbows soft and share your weight evenly.
- **common_mistakes**:
  - Placing the hands too far forward.
  - Sagging or rounding the back.
  - Locking the elbows.
- **modifications**:
  - Pad the knees with a folded blanket.
  - If wrists are uncomfortable, rest seated on a stable chair with hands on thighs instead.
- **contraindications**:
  - Avoid or modify if: you have wrist, shoulder, knee, or back pain; use padding or a seated alternative.
  - Avoid or modify if: you are pregnant and find kneeling uncomfortable; use a chair.
- **easier**: `easy-pose`
- **harder**: `cat-cow`, `downward-facing-dog`
- **keyframes**:
  1. 2 s — Start: upright kneeling, knees hip-width, shins and tops of feet on a padded mat, torso vertical; arms hang by sides, gaze forward.
  2. 4 s — Entry (exhale): hinge from the hips to bring both palms to the mat directly below the shoulders; finish with arms vertical and torso parallel to the floor.
  3. 8 s — Pose (continuous breathing): thighs vertical, knees about 90°, elbows about 175°; weight shared between hands, knees, and shins; gaze down to the mat.
  4. 4 s — Exit (inhale): shift slightly backward, lift the hands sequentially, and raise the torso slowly to the starting upright kneeling position.
- **caution_flags**: `wrist-load`, `knee-load`
- **muscles_working**: Core, Front Delts, Upper Back, Forearms, Triceps
- **muscles_stretched**: none (no primary stretch)
- **wrong_form_variants**:
  - label: Hands too far forward
    source_mistake: Placing the hands too far forward.
    animation: Place both hands about 6–8 cm forward of the shoulders, keeping knees under hips.
    correction: Bring your wrists directly under your shoulders.
  - label: Back slightly sagging
    source_mistake: Sagging or rounding the back.
    animation: Lower the belly about 3–4 cm while keeping hands and knees planted and the neck neutral.
    correction: Gently engage your abdomen to bring your back to a flat, neutral line.

- **text_only_mistakes**:
  - Locking the elbows.
- **summary**: A neutral hands-and-knees position used to warm up and move between floor poses.
- **benefits**:
  - Practices supporting the trunk on hands and knees.
  - Provides a stable transition between kneeling poses.

- **flashcard_key_info**:
  - front: Tabletop Pose — Bharmānāsana (Bharmanasana)
  - back:
    - Cue: Place your knees directly under your hips.
    - Cue: Keep your back flat and your neck in line with your spine.
    - Caution: Pad your knees or use a seated alternative if your wrists hurt.

- **alt_text**: A figure is on hands and knees with a flat back, wrists directly under the shoulders and knees directly under the hips.


### Sphinx Pose

- **id**: `sphinx-pose`
- **english_name**: Sphinx Pose
- **sanskrit_name**: Sālamba Bhujaṅgāsana
- **sanskrit_ascii**: Salamba Bhujangasana
- **category**: backbend, prone
- **difficulty**: 1
- **cues**:
  - Lie on your stomach and place your forearms on the mat.
  - Keep your elbows under or slightly in front of your shoulders.
  - Lift your chest gently while keeping hips and legs down.
  - Relax your shoulders and look forward and slightly down.
- **common_mistakes**:
  - Pushing the chest up so high that the lower back pinches.
  - Shrugging the shoulders.
  - Tilting the head far back.
- **modifications**:
  - Walk the elbows forward to reduce the height of the chest.
  - Place a folded blanket under the elbows or hips for comfort.
- **contraindications**:
  - Avoid or modify if: you are pregnant; avoid prone poses.
  - Avoid or modify if: you have back or neck pain, or recent abdominal surgery.
  - Avoid or modify if: you have a heart condition or high blood pressure; use a low variation and do not strain.
- **easier**: `childs-pose`
- **harder**: `cobra-pose`, `locust-pose`
- **keyframes**:
  1. 2 s — Start: prone, legs extended and hip-width, tops of feet down, forehead on mat; forearms on mat beside chest, palms down.
  2. 4 s — Entry (inhale): press lightly through forearms to raise the chest; place elbows about 5–10 cm in front of the shoulder line; torso rises about 20–25°, elbows about 90–110°.
  3. 8 s — Pose (continuous breathing): pelvis and legs remain on mat; weight on forearms, pelvis, and legs; neck continues the spine, gaze about 60 cm ahead.
  4. 4 s — Exit (exhale): lower the chest and forehead slowly to the starting prone position.
- **caution_flags**: `prone-pregnancy`, `backbend`
- **muscles_working**: Lower Back, Upper Back, Forearms
- **muscles_stretched**: Core, Chest
- **wrong_form_variants**:
  - label: Shoulders shrugged
    source_mistake: Shrugging the shoulders.
    animation: Raise both shoulders about 3 cm toward the ears, keeping the forearms planted and chest at its normal height.
    correction: Press lightly through your forearms and ease your shoulders down.

- **text_only_mistakes**:
  - Pushing the chest up so high that the lower back pinches.
  - Tilting the head far back.
- **summary**: A low backbend lying on the stomach and supporting the upper body on the forearms.
- **benefits**:
  - Practices gentle spinal extension.
  - Supports the upper body with less direct pressure on the wrists than Cobra may involve.

- **flashcard_key_info**:
  - front: Sphinx Pose — Sālamba Bhujaṅgāsana (Salamba Bhujangasana)
  - back:
    - Cue: Keep your elbows under or slightly in front of your shoulders.
    - Cue: Lift your chest gently while keeping hips and legs down.
    - Caution: Avoid during pregnancy and keep the backbend low.

- **alt_text**: A figure lies face down with the chest slightly raised, supported by the forearms, while the pelvis and legs remain on the floor.


### Low Lunge (Knee Down)

- **id**: `low-lunge`
- **english_name**: Low Lunge (Knee Down)
- **sanskrit_name**: Añjaneyāsana
- **sanskrit_ascii**: Anjaneyasana
- **category**: kneeling, hip-opener
- **difficulty**: 1
- **cues**:
  - Start on hands and knees and step one foot forward between your hands.
  - Pad the back knee and keep it on the mat.
  - Stack the front knee over the front ankle.
  - Lengthen your torso upward with your hands on your hips.
  - Move your hips forward only until you feel a gentle stretch.
- **common_mistakes**:
  - Letting the front knee travel past the toes or collapse inward.
  - Arching the lower back.
  - Putting unpadded pressure on the back knee.
- **modifications**:
  - Place both hands on high blocks on either side of the front foot, or hold a stable chair.
  - Shorten the stance; keep hands at the chest or hips instead of lifting the arms overhead.
- **contraindications**:
  - Avoid or modify if: you have knee, hip, ankle, or back pain.
  - Avoid or modify if: you have a heart condition or high blood pressure; keep hands on hips or blocks.
  - Avoid or modify if: you are pregnant; use blocks or a chair and avoid a deep stretch.
- **easier**: `tabletop`, `childs-pose`
- **harder**: `warrior-i`
- **keyframes**:
  1. 2 s — Start: tabletop on a padded mat, wrists under shoulders, knees under hips, gaze down.
  2. 4 s — Entry: step the right foot forward between the hands, placing the whole right foot flat; left knee remains on mat with left shin and top of left foot behind.
  3. 4 s — Entry (inhale): raise torso to upright and place hands on hips; right knee about 100–110° directly above right ankle; left hip extends gently, left knee on mat.
  4. 8 s — Pose (continuous breathing): hold with pelvis neutral, weight shared between right foot and padded left knee; gaze forward. Arms overhead are optional.
  5. 5 s — Exit (exhale): return hands to mat, step right foot back, and resume the starting tabletop position.
- **caution_flags**: `knee-load`, `hip-load`, `arms-overhead`, `pregnancy-modify`
- **muscles_working**: Quads, Glutes, Core, Abductors
- **muscles_stretched**: Hip Flexors, Quads
- **wrong_form_variants**:
  - label: Front knee too far forward
    source_mistake: Letting the front knee travel past the toes or collapse inward.
    animation: Shift the front knee about 3–4 cm forward so it is just over or slightly past the toes; keep the heel down and the knee tracking over the toes.
    correction: Move your hips back slightly to stack your front knee over your ankle.
  - label: Lower back slightly arched
    source_mistake: Arching the lower back.
    animation: Tilt the pelvis forward slightly so the lower ribs move forward about 2–3 cm; keep the hands on the hips.
    correction: Keep your pelvis neutral and your ribs over your hips.
  - label: No knee padding
    source_mistake: Putting unpadded pressure on the back knee.
    animation: Fade out or remove the blanket under the back knee without changing the body position.
    correction: Place a folded blanket under your back knee.

- **text_only_mistakes**: none
- **summary**: A half-kneeling lunge with the back knee resting on a padded floor.
- **benefits**:
  - Gently stretches the front of the back hip.
  - Works the front leg to maintain a stable stance.

- **flashcard_key_info**:
  - front: Low Lunge (Knee Down) — Añjaneyāsana (Anjaneyasana)
  - back:
    - Cue: Pad the back knee and keep it on the mat.
    - Cue: Stack the front knee over the front ankle.
    - Caution: Pad your back knee and keep your front knee over your ankle.

- **alt_text**: A figure kneels on the padded left knee with the right foot forward, right knee bent above the right ankle, torso upright, and hands on hips.


### Half Forward Fold

- **id**: `half-forward-fold`
- **english_name**: Half Forward Fold
- **sanskrit_name**: Ardha Uttānāsana
- **sanskrit_ascii**: Ardha Uttanasana
- **category**: forward-fold, standing
- **difficulty**: 1
- **cues**:
  - Bend your knees and push your hips backward.
  - Lengthen your spine as your torso tilts forward.
  - Rest your hands on your thighs, blocks, or a chair.
  - Keep your neck in line with your back.
  - Return upright slowly.
- **common_mistakes**:
  - Rounding the upper back to reach lower.
  - Locking the knees.
  - Craning the neck to look forward.
- **modifications**:
  - Place hands on a stable chair or table and stop with the torso about 45° above the floor.
  - Keep hands high on the thighs with knees bent.
- **contraindications**:
  - Avoid or modify if: you have back or hamstring problems; use a smaller hinge.
  - Avoid or modify if: you have a heart condition, blood-pressure condition, glaucoma, or retinal condition; use the higher version, with your torso at about 45° and your hands on your thighs or a table, and rise slowly.
  - Avoid or modify if: you are pregnant or have osteoporosis; use only a small supported hinge if advised by your clinician.
- **easier**: `mountain-pose`
- **harder**: `standing-forward-fold`
- **keyframes**:
  1. 2 s — Start: Mountain Pose, feet hip-width, hands resting at the front of the thighs; weight even, gaze forward.
  2. 3 s — Entry (exhale): bend knees to about 155° and send hips back; torso inclines to about 45° above horizontal, hands slide a little down the thighs.
  3. 3 s — Entry: continue the hip hinge until the torso is about 20° above horizontal; place hands on the seat of a stable chair in front of the feet; arms extend downward with soft elbows.
  4. 8 s — Pose (continuous breathing): hold a long, flat back; head continues the spine, gaze toward the mat ahead of the feet; weight across both feet.
  5. 5 s — Exit (inhale): return hands to thighs, bring hips forward gradually, and rise through the 45° position to the starting stance.
- **caution_flags**: `head-below-heart`, `pregnancy-modify`
- **muscles_working**: Hamstrings, Glutes, Lower Back, Quads, Core
- **muscles_stretched**: Hamstrings
- **wrong_form_variants**:
  - label: Upper back rounded
    source_mistake: Rounding the upper back to reach lower.
    animation: Keep the hands on the chair and round the upper back about 10–15°, allowing the head to follow the spine.
    correction: Hinge from your hips and use a higher support to keep your back long.

- **text_only_mistakes**:
  - Locking the knees.
  - Craning the neck to look forward.
- **summary**: A partial standing forward bend with a long back and hands on a support.
- **benefits**:
  - Practices the hip hinge.
  - Gently stretches the hamstrings.

- **flashcard_key_info**:
  - front: Half Forward Fold — Ardha Uttānāsana (Ardha Uttanasana)
  - back:
    - Cue: Lengthen your spine as your torso tilts forward.
    - Cue: Rest your hands on your thighs, blocks, or a chair.
    - Caution: Rise slowly; use a chair to stay higher if you have heart or blood-pressure concerns.

- **alt_text**: A figure stands with slightly bent knees and tilts forward from the hips, keeping a long back and placing both hands on the seat of a chair.


### Chair Pose

- **id**: `chair-pose`
- **english_name**: Chair Pose
- **sanskrit_name**: Utkaṭāsana
- **sanskrit_ascii**: Utkatasana
- **category**: standing
- **difficulty**: 2
- **cues**:
  - Stand with feet hip-width apart.
  - Send your hips back as if sitting onto a chair.
  - Keep your knees tracking in line with your toes.
  - Lean your chest forward slightly with a long spine.
  - Keep your hands at your chest or hips.
- **common_mistakes**:
  - Letting the knees collapse inward.
  - Shifting onto the toes.
  - Overarching the lower back.
- **modifications**:
  - Stand in front of a stable chair against a wall and touch the seat lightly before standing.
  - Use a very shallow bend and place a hand on a wall for support.
- **contraindications**:
  - Avoid or modify if: you have knee, hip, ankle, or back pain; use a smaller bend or skip.
  - Avoid or modify if: you have a heart condition or high or low blood pressure; keep holds short, keep hands at chest or hips, and avoid straining.
- **easier**: `mountain-pose`
- **harder**: `warrior-i`, `warrior-ii`
- **keyframes**:
  1. 2 s — Start: Mountain Pose with a stable chair directly behind, hands at chest, weight even across feet, gaze forward.
  2. 4 s — Entry (exhale): send hips backward and bend knees to about 120–130°; hips remain above the chair seat; torso leans forward about 25–30° from vertical with a long spine.
  3. 6 s — Pose (continuous breathing): hold with entire feet grounded, knees behind or approximately above toes, knees tracking forward; gaze forward. Optional version raises arms overhead.
  4. 4 s — Exit (inhale): press through both feet and straighten gradually to the starting Mountain Pose.
- **caution_flags**: `knee-load`, `arms-overhead`
- **muscles_working**: Quads, Glutes, Core, Calves
- **muscles_stretched**: none (no primary stretch)
- **wrong_form_variants**:
  - label: Knees slightly inward
    source_mistake: Letting the knees collapse inward.
    animation: Move both knees about 2–3 cm inward while keeping the same height and both feet flat.
    correction: Track your knees in the same direction as your toes.
  - label: Weight toward toes
    source_mistake: Shifting onto the toes.
    animation: Shift the knees and torso forward slightly and lift both heels about 1–2 cm; if the rigid feet cannot show this cleanly, present this mistake as text only.
    correction: Send your hips back and keep your whole feet on the floor.
  - label: Ribs flaring
    source_mistake: Overarching the lower back.
    animation: Tip the pelvis slightly forward and bring the ribs about 2–3 cm forward without changing squat depth.
    correction: Keep your spine long and your ribs stacked over your pelvis.

- **text_only_mistakes**: none
- **summary**: A shallow squat in which the hips move back as though sitting onto a chair.
- **benefits**:
  - Strengthens the thighs and glutes.
  - Practices a controlled sit-to-stand movement.

- **flashcard_key_info**:
  - front: Chair Pose — Utkaṭāsana (Utkatasana)
  - back:
    - Cue: Send your hips back as if sitting onto a chair.
    - Cue: Keep your knees tracking in line with your toes.
    - Caution: Keep the hold short and avoid straining.

- **alt_text**: A figure stands with knees bent and hips sent back toward a chair, torso leaning slightly forward and palms together at the chest.


### Extended Side Angle Pose

- **id**: `extended-side-angle`
- **english_name**: Extended Side Angle Pose
- **sanskrit_name**: Utthita Pārśvakoṇāsana
- **sanskrit_ascii**: Utthita Parsvakonasana
- **category**: standing
- **difficulty**: 2
- **cues**:
  - Begin in a wide Warrior II stance.
  - Bend your front knee over your front ankle.
  - Reach forward and rest your lower forearm on your front thigh or a block.
  - Lengthen from your back heel through the crown of your head.
  - Keep your neck in line with your spine.
- **common_mistakes**:
  - Collapsing the chest toward the floor.
  - Letting the front knee fall inward.
  - Straightening into a locked back knee.
- **modifications**:
  - Place the lower hand on a high block outside the front foot and keep the upper hand on the hip.
  - Practice a shallower version with the back close to a wall.
- **contraindications**:
  - Avoid or modify if: you have knee, hip, shoulder, or back pain.
  - Avoid or modify if: you have a heart condition, high or low blood pressure, glaucoma, or a retinal condition; use the shallower version near a wall and keep the upper hand on the hip.
- **easier**: `warrior-ii`, `triangle-pose`
- **harder**: `garland-pose`
- **keyframes**:
  1. 2 s — Start: wide stance, right foot pointing forward, left foot turned out about 90°, both legs gently straight; hands on hips, gaze toward the long side of the mat.
  2. 3 s — Entry: bend right knee over right ankle, to about 140° while the torso is upright, opening chest to the side; weight on both feet.
  3. 4 s — Entry (exhale): tilt torso sideways toward the right to about 35–40° above horizontal, while the right knee bends to about 120° over right ankle; rest right forearm lightly on right thigh.
  4. 8 s — Pose (continuous breathing): hold with long spine, left hand on left hip, neck neutral, gaze toward the side wall. Optional version reaches the left arm overhead alongside the ear.
  5. 4 s — Exit (inhale): press into the feet, return torso upright, straighten right leg slightly, and place both hands on hips in the starting stance.
- **caution_flags**: `knee-load`, `arms-overhead`
- **muscles_working**: Quads, Glutes, Adductors, Abductors, Obliques, Core
- **muscles_stretched**: Adductors, Obliques, Lats
- **wrong_form_variants**:
  - label: Chest turning downward
    source_mistake: Collapsing the chest toward the floor.
    animation: Rotate the chest about 10–15° toward the floor while keeping the lower forearm on the front thigh.
    correction: Lengthen your spine and keep your chest open to the side.

- **text_only_mistakes**:
  - Letting the front knee fall inward.
  - Straightening into a locked back knee.
- **summary**: A wide standing pose with one knee bent and the torso lengthened sideways over that leg.
- **benefits**:
  - Strengthens the legs.
  - Stretches the side of the trunk.

- **flashcard_key_info**:
  - front: Extended Side Angle Pose — Utthita Pārśvakoṇāsana (Utthita Parsvakonasana)
  - back:
    - Cue: Bend your front knee over your front ankle.
    - Cue: Reach forward and rest your lower forearm on your front thigh or a block.
    - Caution: Keep your torso high and your front knee aligned with your toes.

- **alt_text**: A figure stands in a wide stance with the right knee bent, right forearm resting on the right thigh, and left hand on the left hip.


### Wide-Legged Forward Fold

- **id**: `wide-legged-forward-fold`
- **english_name**: Wide-Legged Forward Fold
- **sanskrit_name**: Prasārita Pādottānāsana
- **sanskrit_ascii**: Prasarita Padottanasana
- **category**: forward-fold, standing
- **difficulty**: 2
- **cues**:
  - Stand with feet wider than your hips and toes turned slightly inward or forward.
  - Keep your knees soft and hands on your hips.
  - Hinge forward from your hips with a long back.
  - Rest your hands on blocks or a chair.
  - Return to upright slowly.
- **common_mistakes**:
  - Taking such a wide stance that balance suffers.
  - Dropping quickly into the fold.
  - Forcing the head toward the floor.
- **modifications**:
  - Place both hands on blocks on a stable chair seat and keep the torso higher.
  - Narrow the stance and bend the knees more.
- **contraindications**:
  - Avoid or modify if: you have a heart condition, high or low blood pressure, glaucoma, or a retinal condition; use a high support or skip.
  - Avoid or modify if: you have back, hamstring, or inner-thigh problems.
  - Avoid or modify if: you are pregnant or have osteoporosis; use only a supported shallow hinge if your clinician agrees.
- **easier**: `half-forward-fold`, `mountain-pose`
- **harder**: `standing-forward-fold`
- **keyframes**:
  1. 2 s — Start: standing upright, feet about 1.5 times shoulder-width apart, toes forward, hands on hips; weight even, gaze forward.
  2. 4 s — Entry (exhale): soften knees to about 165° and hinge hips backward; torso reaches about 40° above horizontal with a flat back.
  3. 3 s — Entry: lower both hands onto the seat of a stable chair between and slightly in front of the feet; torso ends about 10–20° above horizontal.
  4. 8 s — Pose (continuous breathing): hold with weight evenly on both feet, elbows soft, neck in line with spine, gaze down.
  5. 5 s — Exit (inhale): return hands to hips, lift torso through the halfway position using the bent legs, and return to the starting upright stance.
- **caution_flags**: `head-below-heart`, `pregnancy-modify`
- **muscles_working**: Hamstrings, Glutes, Adductors, Lower Back, Quads
- **muscles_stretched**: Hamstrings, Adductors
- **wrong_form_variants**:
  - label: Stance a little too wide
    source_mistake: Taking such a wide stance that balance suffers.
    animation: Show the starting upright frame and widen the stance by about 15–20 cm; if showing the fold, keep both hands on the chair seat and both feet flat.
    correction: Narrow your stance to a width where you feel steady.

- **text_only_mistakes**:
  - Dropping quickly into the fold.
  - Forcing the head toward the floor.
- **summary**: A forward hip hinge performed with the feet set wider than the hips.
- **benefits**:
  - Stretches the inner and back thighs.
  - Practices hinging from the hips on a wide base.

- **flashcard_key_info**:
  - front: Wide-Legged Forward Fold — Prasārita Pādottānāsana (Prasarita Padottanasana)
  - back:
    - Cue: Keep your knees soft and hands on your hips.
    - Cue: Hinge forward from your hips with a long back.
    - Caution: Head below heart: keep this short and rise slowly.

- **alt_text**: A figure stands with feet wide apart and hinges forward, resting both hands on the seat of a chair in front of it.


### Staff Pose

- **id**: `staff-pose`
- **english_name**: Staff Pose
- **sanskrit_name**: Daṇḍāsana
- **sanskrit_ascii**: Dandasana
- **category**: seated
- **difficulty**: 1
- **cues**:
  - Sit on your sitting bones with both legs extended in front.
  - Flex your feet gently or let them relax.
  - Keep a slight softness in your knees.
  - Lengthen your spine and place your hands on blocks beside your hips.
- **common_mistakes**:
  - Rounding the lower back.
  - Forcing the knees flat against the floor.
  - Shrugging the shoulders.
- **modifications**:
  - Sit on a folded blanket or block to raise the hips.
  - Bend the knees and place a rolled blanket underneath them.
- **contraindications**:
  - Avoid or modify if: you have back or hamstring discomfort; sit higher and bend the knees.
  - Avoid or modify if: you have wrist discomfort; rest hands on the thighs.
- **easier**: `easy-pose`
- **harder**: `seated-forward-fold`, `head-to-knee`
- **keyframes**:
  1. 2 s — Start: seated on a folded blanket, legs extended forward hip-width, knees about 165–170°; hands on thighs; weight on sitting bones, gaze forward.
  2. 3 s — Entry (inhale): place hands on blocks beside the hips and lengthen the torso to vertical; gently flex ankles so toes point upward.
  3. 8 s — Pose (continuous breathing): maintain upright pelvis and spine, relaxed shoulders, and soft knees; most weight remains on sitting bones.
  4. 3 s — Exit (exhale): return hands to thighs and relax feet to the starting position.
- **caution_flags**: none
- **muscles_working**: Core, Lower Back, Quads, Tibialis
- **muscles_stretched**: Hamstrings
- **wrong_form_variants**:
  - label: Lower back rounded
    source_mistake: Rounding the lower back.
    animation: Tilt the pelvis backward about 10–15° and round the lower back slightly while remaining seated on the blanket.
    correction: Sit higher on a folded blanket and bend your knees if needed.
  - label: Shoulders shrugged
    source_mistake: Shrugging the shoulders.
    animation: Raise both shoulders about 3 cm toward the ears while keeping the spine upright.
    correction: Relax your shoulders away from your ears.

- **text_only_mistakes**:
  - Forcing the knees flat against the floor.
- **summary**: An upright seated position with both legs extended forward.
- **benefits**:
  - Practices upright seated posture.
  - Prepares for gentle seated forward folds.

- **flashcard_key_info**:
  - front: Staff Pose — Daṇḍāsana (Dandasana)
  - back:
    - Cue: Flex your feet gently or let them relax.
    - Cue: Keep a slight softness in your knees.
    - Caution: Sit on a higher support and bend your knees if your back rounds.

- **alt_text**: A figure sits upright on a folded blanket with both legs extended forward and hands on blocks beside the hips.


### Seated Forward Fold

- **id**: `seated-forward-fold`
- **english_name**: Seated Forward Fold
- **sanskrit_name**: Paścimottānāsana
- **sanskrit_ascii**: Pascimottanasana
- **category**: forward-fold, seated
- **difficulty**: 1
- **cues**:
  - Sit tall with your legs extended and knees comfortably bent.
  - Lengthen your spine before moving forward.
  - Hinge at your hips and lead with your chest.
  - Use a strap around your feet if you want a gentle handhold.
  - Return upright slowly.
- **common_mistakes**:
  - Pulling yourself forward by the strap.
  - Forcing the knees straight.
  - Rounding the back to reach the feet.
- **modifications**:
  - Sit on a folded blanket and bend both knees.
  - Loop a strap around the midfoot and hold it loosely; stop when you feel a mild hamstring stretch.
- **contraindications**:
  - Avoid or modify if: you have a back or disc problem, hamstring injury, or osteoporosis; keep the fold small.
  - Avoid or modify if: you have a heart condition, blood-pressure condition, glaucoma, or retinal condition; remain in a high hinge and rise slowly.
  - Avoid or modify if: you are pregnant; widen the legs and fold only slightly.
- **easier**: `staff-pose`
- **harder**: `head-to-knee`
- **keyframes**:
  1. 2 s — Start: seated on a folded blanket, legs forward with knees about 155°, strap looped around both feet and held loosely; torso upright, gaze forward.
  2. 3 s — Entry (inhale): lengthen upward through the crown while keeping the strap slack.
  3. 4 s — Entry (exhale): hinge forward at the hips until torso is about 50–60° above horizontal; hands retain the loose strap, weight on sitting bones.
  4. 8 s — Pose (continuous breathing): hold a shallow fold with a long back; neck follows the spine, gaze toward the feet. A deeper optional fold would bring the head below the heart; do not show it by default.
  5. 4 s — Exit (inhale): return slowly through the hips to the starting upright position.
- **caution_flags**: `head-below-heart`, `pregnancy-modify`
- **muscles_working**: Hip Flexors, Core
- **muscles_stretched**: Hamstrings, Calves, Lower Back
- **wrong_form_variants**:
  - label: Pulling on the strap
    source_mistake: Pulling yourself forward by the strap.
    animation: Shorten the visible slack in the strap and draw the elbows back about 10–15°; do not increase the fold beyond an additional 5°.
    correction: Hold the strap loosely and move forward only as far as comfortable.
  - label: Back rounded forward
    source_mistake: Rounding the back to reach the feet.
    animation: Round the upper and middle back about 10–15° while keeping the hips in the same position.
    correction: Lengthen your spine and bend forward from your hips.

- **text_only_mistakes**:
  - Forcing the knees straight.
- **summary**: A shallow forward bend from a seated position, using a loose strap around the feet.
- **benefits**:
  - Gently stretches the hamstrings.
  - Practices hinging forward while seated.

- **flashcard_key_info**:
  - front: Seated Forward Fold — Paścimottānāsana (Pascimottanasana)
  - back:
    - Cue: Lengthen your spine before moving forward.
    - Cue: Hinge at your hips and lead with your chest.
    - Caution: Never pull yourself forward with the strap; bend your knees if needed.

- **alt_text**: A figure sits with legs extended and knees slightly bent, leaning forward slightly while holding a loose strap looped around the feet.


### Bound Angle Pose

- **id**: `bound-angle`
- **english_name**: Bound Angle Pose
- **sanskrit_name**: Baddha Koṇāsana
- **sanskrit_ascii**: Baddha Konasana
- **category**: hip-opener, seated
- **difficulty**: 1
- **cues**:
  - Sit on a cushion and bend both knees.
  - Bring the soles of your feet together.
  - Keep your feet a comfortable distance from your pelvis.
  - Rest your hands on your thighs and sit tall.
  - Let your knees open only as far as comfortable.
- **common_mistakes**:
  - Pressing the knees down toward the floor.
  - Pulling the feet too close to the groin.
  - Collapsing the chest.
- **modifications**:
  - Support each outer thigh with a block or folded blanket.
  - Move the feet farther away from the pelvis, or sit on a stable chair with both feet on the floor.
- **contraindications**:
  - Avoid or modify if: you have groin, hip, or knee pain; reduce the range.
  - Avoid or modify if: you have had hip replacement; follow your clinician's movement restrictions.
- **easier**: `easy-pose`
- **harder**: `reclined-bound-angle`, `garland-pose`
- **keyframes**:
  1. 2 s — Start: seated upright on a cushion, legs extended forward, knees slightly bent; hands on thighs, gaze forward.
  2. 4 s — Entry (exhale): bend both knees and slide the feet toward the pelvis, bringing soles together about 30–40 cm from the pelvis.
  3. 8 s — Pose (continuous breathing): knees open outward, with the outer thighs resting on blocks; torso upright, hands rest lightly on thighs; weight on sitting bones, gaze forward.
  4. 4 s — Exit (inhale): bring knees slightly together, release feet, and extend the legs back to the starting position.
- **caution_flags**: `hip-load`, `knee-load`
- **muscles_working**: Core, Lower Back
- **muscles_stretched**: Adductors, Glutes
- **wrong_form_variants**:
  - label: Feet pulled closer
    source_mistake: Pulling the feet too close to the groin.
    animation: Move the joined feet about 5–7 cm closer to the pelvis, keeping the outer thighs supported on blocks.
    correction: Move your feet away from your body until your knees and hips feel comfortable.
  - label: Chest collapsed
    source_mistake: Collapsing the chest.
    animation: Round the upper back about 10–15° and let the shoulders come slightly forward.
    correction: Sit on a higher cushion and lengthen your spine.

- **text_only_mistakes**:
  - Pressing the knees down toward the floor.
- **summary**: A seated hip stretch with the soles of the feet together and the knees supported.
- **benefits**:
  - Gently stretches the inner thighs.
  - Practices comfortable outward movement at the hips.

- **flashcard_key_info**:
  - front: Bound Angle Pose — Baddha Koṇāsana (Baddha Konasana)
  - back:
    - Cue: Bring the soles of your feet together.
    - Cue: Keep your feet a comfortable distance from your pelvis.
    - Caution: Never push your knees down toward the floor.

- **alt_text**: A figure sits upright with the soles of the feet together, the knees bent outward, the outer thighs resting on yoga blocks, and the hands on the thighs.


### Easy Seated Spinal Twist

- **id**: `seated-spinal-twist`
- **english_name**: Easy Seated Spinal Twist
- **sanskrit_name**: Parivṛtta Sukhāsana
- **sanskrit_ascii**: Parivrtta Sukhasana
- **category**: twist, seated
- **difficulty**: 1
- **cues**:
  - Sit tall in a comfortable cross-legged position.
  - Inhale and lengthen your spine.
  - Exhale and turn gently a small amount to one side.
  - Keep both sitting bones grounded.
  - Use your hands only for light support.
- **common_mistakes**:
  - Pulling deeper into the twist with the arms.
  - Rounding forward before turning.
  - Turning mostly from the neck.
- **modifications**:
  - Sit on a cushion or a stable chair with feet flat.
  - Keep the twist within a very small range and rest hands on the thighs.
- **contraindications**:
  - Avoid or modify if: you have back or neck pain, a spinal disc problem, or osteoporosis.
  - Avoid or modify if: you are pregnant; turn only slightly from the upper back, keep space around the abdomen, and follow your clinician's advice.
  - Avoid or modify if: you have had recent abdominal or spinal surgery.
- **easier**: `easy-pose`
- **harder**: `supine-twist`
- **keyframes**:
  1. 2 s — Start: seated on a folded blanket, right shin crossed in front of left, torso upright; hands on thighs, weight on sitting bones, gaze forward.
  2. 2 s — Entry (inhale): lengthen the spine upward without changing the pelvis.
  3. 4 s — Entry (exhale): rotate the rib cage about 25–35° to the right; place left hand on right knee and right hand lightly beside the right hip; head turns with the chest, without extra neck rotation.
  4. 8 s — Pose (continuous breathing): hold the gentle rotation with both sitting bones grounded and spine tall; gaze follows the direction of the chest.
  5. 4 s — Exit: rotate smoothly back through center to the starting position.
- **caution_flags**: `twist`, `pregnancy-modify`, `knee-load`
- **muscles_working**: Obliques, Core, Lower Back
- **muscles_stretched**: Obliques, Glutes, Upper Back
- **wrong_form_variants**:
  - label: Rounding before turning
    source_mistake: Rounding forward before turning.
    animation: Before the turn, round the upper back and lean forward about 10–15°, then rotate only about 15–20°.
    correction: Sit tall first, then turn gently.
  - label: Head turning farther
    source_mistake: Turning mostly from the neck.
    animation: Keep the torso at its normal rotation and turn the head an additional 15° in the same direction.
    correction: Turn your head only as far as your chest turns.

- **text_only_mistakes**:
  - Pulling deeper into the twist with the arms.
- **summary**: A small seated rotation performed in a comfortable cross-legged position.
- **benefits**:
  - Practices gentle rotation through the trunk.
  - Encourages an upright seated posture during rotation.

- **flashcard_key_info**:
  - front: Easy Seated Spinal Twist — Parivṛtta Sukhāsana (Parivrtta Sukhasana)
  - back:
    - Cue: Inhale and lengthen your spine.
    - Cue: Exhale and turn gently a small amount to one side.
    - Caution: Keep the twist small, especially during pregnancy.

- **alt_text**: A figure sits cross-legged and turns slightly to the right, with the left hand on the right knee and the right hand beside the hip.


### Head-to-Knee Pose

- **id**: `head-to-knee`
- **english_name**: Head-to-Knee Pose
- **sanskrit_name**: Jānu Śīrṣāsana
- **sanskrit_ascii**: Janu Sirsasana
- **category**: forward-fold, seated
- **difficulty**: 1
- **cues**:
  - Sit tall and extend one leg forward.
  - Bend the other knee outward and place that foot against the inner thigh.
  - Turn your chest toward the extended leg.
  - Hinge forward slightly from your hips.
  - Do not try to bring your head to your knee.
- **common_mistakes**:
  - Pulling the bent knee toward the floor.
  - Rounding heavily through the back.
  - Forcing the extended knee straight.
- **modifications**:
  - Sit on a folded blanket, bend the extended knee, and support the bent knee with a block.
  - Loop a strap around the extended foot and keep it loose.
- **contraindications**:
  - Avoid or modify if: you have knee, hip, hamstring, or back pain.
  - Avoid or modify if: you have a heart condition, blood-pressure condition, glaucoma, or retinal condition; stay in a high hinge.
  - Avoid or modify if: you are pregnant or have osteoporosis; use a small supported movement or skip.
- **easier**: `staff-pose`, `bound-angle`
- **harder**: `seated-forward-fold`, `reclined-hand-to-big-toe`
- **keyframes**:
  1. 2 s — Start: seated upright on a folded blanket, both legs extended forward, knees slightly bent; hands beside hips, gaze forward.
  2. 4 s — Entry: bend the left knee outward and place left sole against the right inner thigh; keep right leg extended with a soft knee.
  3. 4 s — Entry (exhale): square chest toward the right leg and hinge forward to about 50–60° above horizontal; rest both hands on the right thigh or shin.
  4. 8 s — Pose (continuous breathing): hold with a long spine, left knee supported by a block, weight mainly on sitting bones; neck neutral, gaze along the right leg.
  5. 5 s — Exit (inhale): raise the torso slowly to upright, then extend the left leg back to the starting position.
- **caution_flags**: `head-below-heart`, `hip-load`, `knee-load`, `pregnancy-modify`
- **muscles_working**: Core, Hip Flexors
- **muscles_stretched**: Hamstrings, Adductors
- **wrong_form_variants**:
  - label: Back rounded
    source_mistake: Rounding heavily through the back.
    animation: Keep the same hip position and round the upper and middle back about 10–15°.
    correction: Sit higher, lengthen your spine, and hinge forward from your hips.

- **text_only_mistakes**:
  - Pulling the bent knee toward the floor.
  - Forcing the extended knee straight.
- **summary**: A seated forward bend toward one extended leg, with the other knee bent outward.
- **benefits**:
  - Gently stretches the hamstring of the extended leg.
  - Gently stretches the inner thigh of the bent leg.

- **flashcard_key_info**:
  - front: Head-to-Knee Pose — Jānu Śīrṣāsana (Janu Sirsasana)
  - back:
    - Cue: Bend the other knee outward and place that foot against the inner thigh.
    - Cue: Turn your chest toward the extended leg.
    - Caution: Support the bent knee and do not try to bring your head to your knee.

- **alt_text**: A figure sits with the right leg extended and the left knee bent outward, leaning slightly toward the right leg.


### Supine Spinal Twist

- **id**: `supine-twist`
- **english_name**: Supine Spinal Twist
- **sanskrit_name**: Supta Matsyendrāsana
- **sanskrit_ascii**: Supta Matsyendrasana
- **category**: twist, supine
- **difficulty**: 1
- **cues**:
  - Lie on your back and bring both knees toward your chest.
  - Open your arms out to the sides as comfortable.
  - Lower both knees a short distance to one side.
  - Keep both shoulders relaxed on the mat.
  - Return to center slowly before changing sides.
- **common_mistakes**:
  - Dropping the knees all the way down by force.
  - Lifting the opposite shoulder off the mat.
  - Turning the head farther than is comfortable.
- **modifications**:
  - Place a bolster or folded blanket under the knees to limit the range.
  - Practice with one leg at a time, keeping the other leg bent with its foot on the mat.
- **contraindications**:
  - Avoid or modify if: you have back, neck, hip, or knee pain.
  - Avoid or modify if: you are pregnant; use a supported side-lying position or skip, following your clinician's advice.
- **easier**: `knees-to-chest`
- **harder**: `seated-spinal-twist`
- **keyframes**:
  1. 2 s — Start: lying supine, knees bent about 90°, feet flat and hip-width; arms beside torso, gaze toward ceiling.
  2. 3 s — Entry (inhale): draw both knees above hips so hips and knees are about 90°; open arms to a comfortable T shape, palms up.
  3. 4 s — Entry (exhale): let both knees move together about 35–45° toward the right, onto a bolster; both shoulders and the back of the head remain on the mat.
  4. 8 s — Pose (continuous breathing): hold with knees supported; weight across back, head, arms, and bolster; gaze toward ceiling.
  5. 4 s — Exit (inhale): return knees to center, lower feet to the mat, and bring arms beside torso to restore the start.
- **caution_flags**: `twist`, `supine-pregnancy`
- **muscles_working**: Obliques, Core
- **muscles_stretched**: Obliques, Lower Back, Glutes
- **wrong_form_variants**:
  - label: Opposite shoulder lifting
    source_mistake: Lifting the opposite shoulder off the mat.
    animation: Lift the left shoulder about 2–3 cm off the mat while the knees stay supported on the bolster to the right.
    correction: Bring your knees back toward center until both shoulders rest comfortably.

- **text_only_mistakes**:
  - Dropping the knees all the way down by force.
  - Turning the head farther than is comfortable.
- **summary**: A gentle twist lying on the back, with both bent knees resting to one side.
- **benefits**:
  - Gently stretches the trunk and outer hips.
  - Practices rotation with the body supported by the floor.

- **flashcard_key_info**:
  - front: Supine Spinal Twist — Supta Matsyendrāsana (Supta Matsyendrasana)
  - back:
    - Cue: Open your arms out to the sides as comfortable.
    - Cue: Lower both knees a short distance to one side.
    - Caution: Support your knees and keep both shoulders on the floor.

- **alt_text**: A figure lies on its back with arms open to the sides and both bent knees resting together on a bolster to the right.


### Happy Baby Pose

- **id**: `happy-baby`
- **english_name**: Happy Baby Pose
- **sanskrit_name**: Ānanda Bālāsana
- **sanskrit_ascii**: Ananda Balasana
- **category**: supine, hip-opener
- **difficulty**: 2
- **cues**:
  - Lie on your back and draw your knees toward your chest.
  - Open your knees wider than your torso.
  - Hold the backs of your thighs, your shins, or a strap.
  - Keep your knees roughly above your ankles.
  - Keep your head and lower back resting comfortably.
- **common_mistakes**:
  - Pulling too hard on the legs.
  - Lifting the head or shoulders.
  - Letting the knees drift too close to the armpits under strain.
- **modifications**:
  - Hold the backs of the thighs or loop a strap around each foot or thigh.
  - Practice one leg at a time, keeping the other foot on the mat.
- **contraindications**:
  - Avoid or modify if: you have hip or knee pain, or a hip replacement.
  - Avoid or modify if: you are pregnant; choose a supported seated hip opener instead.
- **easier**: `knees-to-chest`, `reclined-bound-angle`
- **harder**: `reclined-hand-to-big-toe`
- **keyframes**:
  1. 2 s — Start: lying supine, knees bent about 90°, feet flat, arms beside body; gaze toward ceiling.
  2. 4 s — Entry (exhale): lift both feet and draw knees toward chest, holding behind the thighs.
  3. 3 s — Entry: open knees wider than the hips; move hands to outer shins; hips flexed about 90–110°, knees bent about 90°, ankles roughly below or slightly in line with knees.
  4. 8 s — Pose (continuous breathing): hold with soles facing partly upward; back of head, shoulders, and sacrum remain supported; gaze toward ceiling.
  5. 4 s — Exit: release shins, bring knees together toward center, lower feet to mat, and return arms to the starting position.
- **caution_flags**: `hip-load`, `supine-pregnancy`
- **muscles_working**: Forearms, Biceps, Hip Flexors, Abductors
- **muscles_stretched**: Adductors, Glutes, Lower Back
- **wrong_form_variants**:
  - label: Head lifted
    source_mistake: Lifting the head or shoulders.
    animation: Raise the head and upper shoulders only about 3–5 cm from the mat, keeping the legs in their normal position.
    correction: Rest your head and shoulders on the mat.
  - label: Knees moved toward chest
    source_mistake: Letting the knees drift too close to the armpits under strain.
    animation: Move the knees about 4–5 cm toward the armpits without increasing hip opening.
    correction: Keep your knees comfortably above your ankles.

- **text_only_mistakes**:
  - Pulling too hard on the legs.
- **summary**: A supine pose holding the legs with the knees bent and opened wider than the torso.
- **benefits**:
  - Gently stretches the inner thighs and hips.
  - Provides a supported position for moving the hips.

- **flashcard_key_info**:
  - front: Happy Baby Pose — Ānanda Bālāsana (Ananda Balasana)
  - back:
    - Cue: Open your knees wider than your torso.
    - Cue: Hold the backs of your thighs, your shins, or a strap.
    - Caution: Keep your head and shoulders down; skip if your hips feel strained.

- **alt_text**: A figure lies on its back holding both shins, with bent knees opened wider than the torso and feet raised.


### Reclined Bound Angle Pose

- **id**: `reclined-bound-angle`
- **english_name**: Reclined Bound Angle Pose
- **sanskrit_name**: Supta Baddha Koṇāsana
- **sanskrit_ascii**: Supta Baddha Konasana
- **category**: rest, hip-opener
- **difficulty**: 1
- **cues**:
  - Lie back on a mat or an inclined bolster.
  - Bend your knees and bring the soles of your feet together.
  - Let your outer thighs rest on pillows or blocks.
  - Rest your arms beside you and breathe naturally.
- **common_mistakes**:
  - Leaving the knees unsupported when the hips feel strained.
  - Pulling the heels too close to the body.
  - Lying flat when that position is uncomfortable.
- **modifications**:
  - Place pillows under the outer thighs and keep the feet farther from the pelvis.
  - Recline on an inclined bolster; during pregnancy, choose a supported seated alternative if lying back is unsuitable.
- **contraindications**:
  - Avoid or modify if: you have groin, hip, knee, or back pain.
  - Avoid or modify if: you are pregnant; limit time on your back and use an incline or another position as advised.
  - Avoid or modify if: you have a heart condition that makes lying flat uncomfortable; use an inclined support.
- **easier**: `knees-to-chest`
- **harder**: `bound-angle`, `happy-baby`
- **keyframes**:
  1. 2 s — Start: lying supine, both knees bent about 90°, feet flat and hip-width; arms beside body, gaze toward ceiling.
  2. 4 s — Entry (exhale): bring the soles together and let the knees fall outward onto pillows; feet remain about 30–40 cm from the pelvis.
  3. 12 s — Pose (continuous breathing): back and head fully supported, outer thighs on pillows, arms relaxed about 20° from torso; no active pulling.
  4. 4 s — Exit (inhale): bring the knees gently back together and place feet flat on the mat, returning to the start.
- **caution_flags**: `supine-pregnancy`, `hip-load`
- **muscles_working**: none (rest)
- **muscles_stretched**: Adductors, Glutes
- **wrong_form_variants**:
  - label: Unsupported legs
    source_mistake: Leaving the knees unsupported when the hips feel strained.
    animation: Move the pillows out from under the outer thighs and let the knees lower only about 3–5 cm; do not drop them to the floor.
    correction: Support your outer thighs with pillows or blocks.
  - label: Heels too close
    source_mistake: Pulling the heels too close to the body.
    animation: Move the joined feet about 5–7 cm closer to the pelvis, keeping the thighs supported.
    correction: Move your feet farther away from your pelvis.

- **text_only_mistakes**:
  - Lying flat when that position is uncomfortable.
- **summary**: A resting supine position with the soles together and the outer thighs supported.
- **benefits**:
  - Gently stretches the inner thighs.
  - Offers a supported resting position.

- **flashcard_key_info**:
  - front: Reclined Bound Angle Pose — Supta Baddha Koṇāsana (Supta Baddha Konasana)
  - back:
    - Cue: Bend your knees and bring the soles of your feet together.
    - Cue: Let your outer thighs rest on pillows or blocks.
    - Caution: During pregnancy, limit time lying on your back and use an incline or another position as advised.

- **alt_text**: A figure lies on its back with the soles of the feet together and bent knees resting outward on pillows.


### Knees-to-Chest Pose

- **id**: `knees-to-chest`
- **english_name**: Knees-to-Chest Pose
- **sanskrit_name**: Apānāsana
- **sanskrit_ascii**: Apanasana
- **category**: supine, rest
- **difficulty**: 1
- **cues**:
  - Lie on your back with your knees bent.
  - Bring one knee, then the other, toward your chest.
  - Hold behind your thighs or on your shins.
  - Keep your head, shoulders, and neck relaxed.
  - Lower one foot at a time.
- **common_mistakes**:
  - Pulling hard on the knees themselves.
  - Lifting the head to look at the knees.
  - Dropping the feet down abruptly.
- **modifications**:
  - Draw in only one knee at a time while the other foot stays on the mat.
  - Use a strap behind the thighs if reaching them is uncomfortable.
- **contraindications**:
  - Avoid or modify if: you have hip, knee, or back pain.
  - Avoid or modify if: you are pregnant; bring knees to the sides only if comfortable, or use side-lying rest. Avoid abdominal compression.
- **easier**: `savasana`
- **harder**: `happy-baby`, `supine-twist`
- **keyframes**:
  1. 2 s — Start: lying supine, knees bent about 90°, feet flat and hip-width; arms beside torso, gaze toward ceiling.
  2. 3 s — Entry (exhale): lift the right foot and hold behind the right thigh, bringing the right hip to about 100° of flexion.
  3. 3 s — Entry: bring the left leg up in the same way; both hips about 100–110°, knees about 90–110°, with a comfortable gap between thighs and abdomen.
  4. 8 s — Pose (continuous breathing): hold gently behind thighs; head, shoulders, and back remain on mat, gaze toward ceiling.
  5. 4 s — Exit (inhale): lower the left foot and then the right foot to the mat, release hands, and return to the start.
- **caution_flags**: `supine-pregnancy`
- **muscles_working**: Hip Flexors, Biceps, Forearms, Core
- **muscles_stretched**: Lower Back, Glutes
- **wrong_form_variants**:
  - label: Hands on knees
    source_mistake: Pulling hard on the knees themselves.
    animation: Move both hands from behind the thighs onto the knees without pulling the legs any closer.
    correction: Hold behind your thighs instead of pulling on your knees.
  - label: Head lifted
    source_mistake: Lifting the head to look at the knees.
    animation: Raise the head about 3–5 cm toward the knees while keeping the legs unchanged.
    correction: Rest your head on the mat and relax your neck.

- **text_only_mistakes**:
  - Dropping the feet down abruptly.
- **summary**: A supine pose drawing both knees gently toward the torso.
- **benefits**:
  - Gently stretches the lower back and hips.
  - Provides a neutral resting position after Bridge Pose.

- **flashcard_key_info**:
  - front: Knees-to-Chest Pose — Apānāsana (Apanasana)
  - back:
    - Cue: Bring one knee, then the other, toward your chest.
    - Cue: Hold behind your thighs or on your shins.
    - Caution: Hold behind your thighs and avoid pulling hard.

- **alt_text**: A figure lies on its back holding behind both thighs, with bent knees drawn gently toward the torso.


### Legs Up the Wall

- **id**: `legs-up-the-wall`
- **english_name**: Legs Up the Wall
- **sanskrit_name**: Viparīta Karaṇī
- **sanskrit_ascii**: Viparita Karani
- **category**: rest, supine
- **difficulty**: 1
- **cues**:
  - Sit sideways close to a wall and lower yourself onto your side.
  - Roll onto your back while bringing your legs up against the wall.
  - Keep your hips a comfortable distance from the wall.
  - Rest your arms beside you and keep breathing naturally.
  - Exit by bending your knees and rolling onto your side.
- **common_mistakes**:
  - Swinging the legs up abruptly.
  - Forcing the hips directly against the wall.
  - Standing up quickly afterward.
- **modifications**:
  - Move the hips 15–30 cm away from the wall and bend the knees slightly.
  - Skip this pose and use Knees-to-Chest or Savasana if a mild inversion is unsuitable.
- **contraindications**:
  - Avoid or modify if: you have a heart condition, high or low blood pressure, glaucoma, or a retinal condition; this is a mild inversion, so skip it unless your doctor has approved it.
  - Avoid or modify if: you have hamstring, hip, or back pain.
  - Avoid or modify if: you are pregnant; avoid lying flat on your back for this pose and follow your clinician's advice.
- **easier**: `knees-to-chest`, `savasana`
- **harder**: `reclined-hand-to-big-toe`
- **keyframes**:
  1. 2 s — Start: sitting sideways on the mat with the left hip about 15–20 cm from the wall, knees bent; left hand supports on the mat behind, gaze forward.
  2. 4 s — Entry (exhale): lower onto the left forearm and left side while keeping the knees bent.
  3. 4 s — Entry: roll onto the back and raise both legs onto the wall under control; hips remain 15–20 cm from wall.
  4. 12 s — Pose (continuous breathing): back and head rest on mat; legs extend upward along wall with knees about 170–175°, hips about 90°; arms beside body, palms up; gaze toward ceiling.
  5. 6 s — Exit: bend knees, roll slowly onto the left side, and press up through the forearm and hand to return to the starting seated position.
- **caution_flags**: `mild-inversion`, `supine-pregnancy`
- **muscles_working**: none (rest)
- **muscles_stretched**: Hamstrings, Calves
- **wrong_form_variants**:
  - label: Hips moved toward wall
    source_mistake: Forcing the hips directly against the wall.
    animation: Show the held pose with the hips about 5–8 cm closer to the wall than in the correct version, increasing hip flexion only slightly; keep legs and wall contact consistent.
    correction: Move your hips away from the wall until your legs feel comfortable.

- **text_only_mistakes**:
  - Swinging the legs up abruptly.
  - Standing up quickly afterward.
- **summary**: A passive resting pose lying on the back with the legs supported by a wall; it is a mild inversion.
- **benefits**:
  - Offers a supported position for resting the legs.
  - May gently stretch the backs of the legs.

- **flashcard_key_info**:
  - front: Legs Up the Wall — Viparīta Karaṇī (Viparita Karani)
  - back:
    - Cue: Roll onto your back while bringing your legs up against the wall.
    - Cue: Keep your hips a comfortable distance from the wall.
    - Caution: Mild inversion: skip unless your doctor approves if you have a heart condition, blood-pressure condition, or glaucoma.

- **alt_text**: A figure lies on its back with hips a short distance from a wall, legs extended upward against the wall, and arms resting beside the body.


### Thread the Needle

- **id**: `thread-the-needle`
- **english_name**: Thread the Needle
- **sanskrit_name**: Pārśva Bālāsana
- **sanskrit_ascii**: Parsva Balasana
- **category**: twist, kneeling
- **difficulty**: 1
- **cues**:
  - Start on hands and knees with wrists under shoulders.
  - Slide one arm underneath the other, palm facing up.
  - Rest the side of your shoulder and head on a cushion.
  - Keep your hips above your knees.
  - Press back up slowly to hands and knees.
- **common_mistakes**:
  - Dropping the head directly onto the floor.
  - Forcing the shoulder down.
  - Twisting the neck beyond a comfortable range.
- **modifications**:
  - Place a cushion under the resting shoulder and side of the head.
  - Keep the moving hand on the opposite side of the mat without lowering the shoulder fully.
- **contraindications**:
  - Avoid or modify if: you have shoulder, neck, wrist, or knee pain.
  - Avoid or modify if: you have a heart condition, blood-pressure condition, glaucoma, or retinal condition; keep it short or use a gentle seated twist.
  - Avoid or modify if: you are pregnant; use a smaller range or skip.
- **easier**: `tabletop`
- **harder**: `cat-cow`
- **keyframes**:
  1. 2 s — Start: tabletop, wrists under shoulders, knees under hips, torso parallel to floor; weight shared by hands and knees, gaze down.
  2. 4 s — Entry (exhale): lift the right hand and slide the right arm to the left underneath the left arm, palm up; shift some weight to knees, left hand, and right shoulder.
  3. 2 s — Entry: lower the right shoulder and right side of the head onto a cushion; hips remain above knees.
  4. 8 s — Pose (continuous breathing): hold gentle upper-back rotation; left arm rests softly along the left side or remains supporting; gaze to the left without forcing the neck.
  5. 5 s — Exit (inhale): place left hand under left shoulder, withdraw the right arm, place right palm under right shoulder, and return to tabletop.
- **caution_flags**: `twist`, `head-below-heart`, `wrist-load`, `knee-load`, `shoulder-load`, `pregnancy-modify`
- **muscles_working**: Core, Obliques, Front Delts
- **muscles_stretched**: Upper Back, Rear Delts, Side Delts
- **wrong_form_variants**:
  - label: Head support removed
    source_mistake: Dropping the head directly onto the floor.
    animation: Remove the cushion only if the head still has partial support from the threaded arm; lower the shoulder and head no more than about 3–5 cm. Use a compressed, thinner cushion if removing it would drop the head farther.
    correction: Rest the side of your head and shoulder on a cushion.

- **text_only_mistakes**:
  - Forcing the shoulder down.
  - Twisting the neck beyond a comfortable range.
- **summary**: A gentle kneeling twist in which one arm slides underneath the other.
- **benefits**:
  - Practices gentle rotation of the upper back.
  - Stretches the upper back and shoulder.

- **flashcard_key_info**:
  - front: Thread the Needle — Pārśva Bālāsana (Parsva Balasana)
  - back:
    - Cue: Slide one arm underneath the other, palm facing up.
    - Cue: Rest the side of your shoulder and head on a cushion.
    - Caution: Support your head and keep the twist gentle.

- **alt_text**: A figure kneels with hips above knees, sliding the right arm underneath the left side while the right shoulder and side of the head rest on a cushion.


### Puppy Pose

- **id**: `puppy-pose`
- **english_name**: Puppy Pose
- **sanskrit_name**: Anāhatāsana
- **sanskrit_ascii**: Anahatasana
- **category**: kneeling, forward-fold
- **difficulty**: 2
- **cues**:
  - Start on hands and knees.
  - Walk your hands forward a short distance.
  - Keep your hips stacked above your knees.
  - Let your chest lower slightly while your hips stay up.
  - Rest your forehead on a block.
- **common_mistakes**:
  - Letting the lower back sag deeply.
  - Pushing the shoulders into a painful range.
  - Dropping all body weight onto the forehead.
- **modifications**:
  - Walk the hands only a little forward and rest forearms on a bolster.
  - Use Child's Pose instead for a more restful option.
- **contraindications**:
  - Avoid or modify if: you have a heart condition, blood-pressure condition, glaucoma, or retinal condition; keep it short with the head supported, or skip.
  - Avoid or modify if: you have shoulder, neck, wrist, knee, or back pain.
  - Avoid or modify if: you are pregnant; choose a wider supported position or skip.
- **easier**: `childs-pose`, `tabletop`
- **harder**: `downward-facing-dog`
- **keyframes**:
  1. 2 s — Start: tabletop on a padded mat, wrists under shoulders, knees under hips; gaze down.
  2. 4 s — Entry (exhale): walk hands forward about 20–30 cm while hips remain above knees; thighs stay vertical.
  3. 3 s — Entry: lower forearms and chest partway; rest forehead on a medium block; torso slopes downward from hips to shoulders about 25–35° below horizontal.
  4. 8 s — Pose (continuous breathing): hold with spine long and only a slight extension; weight on shins, knees, and forearms; neck neutral, gaze down.
  5. 5 s — Exit (inhale): press through hands back to tabletop, walking hands backward gradually to restore the start.
- **caution_flags**: `head-below-heart`, `shoulder-load`, `knee-load`, `wrist-load`, `pregnancy-modify`
- **muscles_working**: Core, Front Delts, Upper Back, Glutes
- **muscles_stretched**: Lats, Front Delts, Chest
- **wrong_form_variants**:
  - label: Lower back slightly sagging
    source_mistake: Letting the lower back sag deeply.
    animation: Lower the abdomen about 2–3 cm while keeping hips above knees and forehead on the block.
    correction: Walk your hands back slightly and keep your back long.

- **text_only_mistakes**:
  - Pushing the shoulders into a painful range.
  - Dropping all body weight onto the forehead.
- **summary**: A kneeling pose that extends the arms forward and lowers the chest while keeping the hips above the knees.
- **benefits**:
  - Gently stretches the shoulders and sides of the back.
  - Practices extending the arms while keeping the hips supported.

- **flashcard_key_info**:
  - front: Puppy Pose — Anāhatāsana (Anahatasana)
  - back:
    - Cue: Walk your hands forward a short distance.
    - Cue: Keep your hips stacked above your knees.
    - Caution: Head below heart: keep this short and rise slowly.

- **alt_text**: A figure kneels with hips above the knees, arms and forearms extended forward, and forehead resting on a yoga block.


### Low Locust Pose

- **id**: `locust-pose`
- **english_name**: Low Locust Pose
- **sanskrit_name**: Śalabhāsana
- **sanskrit_ascii**: Salabhasana
- **category**: backbend, prone
- **difficulty**: 2
- **cues**:
  - Lie on your stomach with arms beside you and palms down.
  - Keep your legs extended and hips on the mat.
  - Lift your chest only a few inches.
  - Lift your thighs only slightly, or keep them on the mat.
  - Keep looking down and lower slowly.
- **common_mistakes**:
  - Cranking the head upward.
  - Lifting so high that the lower back compresses.
  - Holding the breath while lifting.
- **modifications**:
  - Lift only the chest a few centimeters and keep both legs on the mat.
  - Practice Sphinx Pose instead.
- **contraindications**:
  - Avoid or modify if: you are pregnant; avoid prone poses.
  - Avoid or modify if: you have back or neck pain, or recent abdominal or back surgery.
  - Avoid or modify if: you have a heart condition or high blood pressure; skip or use a very gentle alternative after consulting your doctor.
- **easier**: `sphinx-pose`, `cobra-pose`
- **harder**: `bridge-pose`
- **keyframes**:
  1. 2 s — Start: prone, legs extended hip-width, tops of feet down, forehead resting on mat; arms beside torso, palms down.
  2. 3 s — Entry (inhale): lift chest about 8–10 cm and raise arms a few centimeters; torso rises about 10–15° from the floor.
  3. 2 s — Entry: lift both thighs only about 3–5 cm, keeping knees soft and pelvis in contact with the mat.
  4. 5 s — Pose (continuous breathing): hold the low lift; weight mainly through abdomen and pelvis; neck in line with spine, gaze toward mat ahead.
  5. 3 s — Exit (exhale): lower thighs, chest, arms, and forehead gently to the starting position.
- **caution_flags**: `prone-pregnancy`, `backbend`
- **muscles_working**: Lower Back, Glutes, Hamstrings, Upper Back, Rear Delts
- **muscles_stretched**: Chest, Hip Flexors
- **wrong_form_variants**:
  - label: Slightly higher lift
    source_mistake: Lifting so high that the lower back compresses.
    animation: Raise the chest about 3 cm higher than the normal low lift, keeping the neck in line with the spine and the pelvis on the mat.
    correction: Keep the lift small and spread the movement evenly through your back.

- **text_only_mistakes**:
  - Cranking the head upward.
  - Holding the breath while lifting.
- **summary**: A small lift of the chest, arms, and thighs performed while lying face down.
- **benefits**:
  - Works the muscles of the back and glutes.
  - Practices a low, controlled backbend.

- **flashcard_key_info**:
  - front: Low Locust Pose — Śalabhāsana (Salabhasana)
  - back:
    - Cue: Keep your legs extended and hips on the mat.
    - Cue: Lift your chest only a few inches.
    - Caution: Avoid during pregnancy; do not lift high or hold your breath.

- **alt_text**: A figure lies face down with the chest, arms beside the body, and thighs lifted only slightly off the floor.


### Supported Garland Pose

- **id**: `garland-pose`
- **english_name**: Supported Garland Pose
- **sanskrit_name**: Mālāsana
- **sanskrit_ascii**: Malasana
- **category**: hip-opener, standing
- **difficulty**: 3
- **cues**:
  - Place a stable chair or high support directly behind you.
  - Stand with feet wider than your hips and toes turned outward.
  - Sit your hips down and back between your feet.
  - Rest your hands together at your chest.
  - Keep heels supported and stand up slowly.
- **common_mistakes**:
  - Forcing the hips down into a deep squat.
  - Letting the knees collapse inward.
  - Losing balance by shifting backward.
- **modifications**:
  - Sit back onto a high block or a stable chair, keeping the squat shallow.
  - Place a folded blanket under the heels if they lift off the floor.
- **contraindications**:
  - Avoid or modify if: you have knee, hip, ankle, or back pain.
  - Avoid or modify if: you have balance problems or dizziness.
  - Avoid or modify if: you have a heart condition or high or low blood pressure; keep the hold short and stand up slowly.
  - Avoid or modify if: you are pregnant; use a chair or skip according to your clinician's advice.
- **easier**: `chair-pose`, `bound-angle`
- **harder**: `tree-pose`
- **keyframes**:
  1. 2 s — Start: standing with feet wider than hips, toes turned out about 20–30°, hands at chest; a stable chair is directly behind; gaze forward.
  2. 5 s — Entry (exhale): bend hips and knees and lower toward the chair; knees track outward in line with toes; stop when seated lightly on the chair or high support.
  3. 6 s — Pose (continuous breathing): hips at or slightly above knee height, knees about 90–100°, heels supported; weight shared between feet and chair; torso inclined about 20–30° forward, chest comfortable, gaze forward.
  4. 5 s — Exit (inhale): press through both feet and rise slowly, bringing the torso upright into the starting stance.
- **caution_flags**: `knee-load`, `hip-load`, `balance`, `pregnancy-modify`
- **muscles_working**: Quads, Glutes, Abductors, Core
- **muscles_stretched**: Adductors, Calves
- **wrong_form_variants**:
  - label: Knees slightly inward
    source_mistake: Letting the knees collapse inward.
    animation: While remaining supported by the chair, move both knees about 2–3 cm inward, keeping feet flat.
    correction: Keep your knees pointing in the same direction as your toes.

- **text_only_mistakes**:
  - Forcing the hips down into a deep squat.
  - Losing balance by shifting backward.
- **summary**: A supported, shallow squat using a chair or high block.
- **benefits**:
  - Practices squatting with support.
  - Gently opens the hips within a comfortable range.

- **flashcard_key_info**:
  - front: Supported Garland Pose — Mālāsana (Malasana)
  - back:
    - Cue: Stand with feet wider than your hips and toes turned outward.
    - Cue: Sit your hips down and back between your feet.
    - Caution: Optional progression: use support and avoid forcing a deep squat.

- **alt_text**: A figure sits lightly in a wide squat on a chair, with feet turned slightly outward and palms together at the chest.


### Reclined Hand-to-Big-Toe Pose with Strap

- **id**: `reclined-hand-to-big-toe`
- **english_name**: Reclined Hand-to-Big-Toe Pose with Strap
- **sanskrit_name**: Supta Pādāṅguṣṭhāsana
- **sanskrit_ascii**: Supta Padangusthasana
- **category**: supine
- **difficulty**: 2
- **cues**:
  - Lie on your back with both knees bent.
  - Loop a strap around the sole of one foot.
  - Raise that leg gradually, keeping the knee soft.
  - Keep your hips and shoulders relaxed on the mat.
  - Lower the leg slowly.
- **common_mistakes**:
  - Pulling the leg aggressively with the strap.
  - Locking the raised knee.
  - Lifting the head or opposite hip.
- **modifications**:
  - Keep the raised knee more bent and hold behind the thigh.
  - Keep the other foot flat on the mat with the knee bent.
- **contraindications**:
  - Avoid or modify if: you have hamstring, hip, or back pain.
  - Avoid or modify if: you are pregnant; avoid prolonged lying on your back and use another position as advised.
- **easier**: `knees-to-chest`, `happy-baby`
- **harder**: `standing-forward-fold`, `head-to-knee`
- **keyframes**:
  1. 2 s — Start: lying supine, both knees bent about 90°, feet flat; a strap rests across the hands near the hips; gaze toward ceiling.
  2. 3 s — Entry: lift right knee toward chest and loop the strap around the right midfoot; left foot stays on the mat.
  3. 4 s — Entry (exhale): extend right leg upward and slightly forward to about 60–70° of hip flexion; right knee about 165–170°; pelvis remains level.
  4. 8 s — Pose (continuous breathing): hold the strap with relaxed arms and shoulders; head and back supported, gaze toward ceiling.
  5. 5 s — Exit: bend right knee, remove strap, lower right foot to mat, and return hands to the starting position.
- **caution_flags**: `supine-pregnancy`, `hip-load`
- **muscles_working**: Hip Flexors, Quads, Forearms, Core
- **muscles_stretched**: Hamstrings, Calves
- **wrong_form_variants**:
  - label: Head lifted
    source_mistake: Lifting the head or opposite hip.
    animation: Raise the head about 3–5 cm from the mat while keeping the raised leg at the same angle.
    correction: Rest your head on the mat and keep both hips level.

- **text_only_mistakes**:
  - Pulling the leg aggressively with the strap.
  - Locking the raised knee.
- **summary**: A supine hamstring stretch that raises one leg with a strap around the foot.
- **benefits**:
  - Gently stretches the hamstring.
  - Practices lifting one leg while keeping the pelvis steady.

- **flashcard_key_info**:
  - front: Reclined Hand-to-Big-Toe Pose with Strap — Supta Pādāṅguṣṭhāsana (Supta Padangusthasana)
  - back:
    - Cue: Loop a strap around the sole of one foot.
    - Cue: Raise that leg gradually, keeping the knee soft.
    - Caution: Keep the raised knee soft and do not pull hard on the strap.

- **alt_text**: A figure lies on its back with the left foot on the floor and the right leg raised, holding a strap looped around the right foot.


### Reclined Figure-Four Pose

- **id**: `reclined-figure-four`
- **english_name**: Reclined Figure-Four Pose
- **sanskrit_name**: Sūcīrandhrāsana
- **sanskrit_ascii**: Sucirandhrasana
- **category**: hip-opener, supine
- **difficulty**: 1
- **cues**:
  - Lie on your back with both knees bent and feet flat.
  - Rest one ankle across the opposite thigh, just above the knee.
  - Keep the crossed foot gently flexed.
  - Hold behind the supporting thigh if you lift it.
  - Uncross slowly before lowering down.
- **common_mistakes**:
  - Pressing on the crossed knee.
  - Resting the ankle directly on the kneecap.
  - Lifting the head or shoulders.
- **modifications**:
  - Leave the supporting foot on the mat throughout.
  - Loop a strap around the back of the supporting thigh to avoid reaching.
- **contraindications**:
  - Avoid or modify if: you have knee or hip pain, or a hip replacement; skip or follow your clinician's restrictions.
  - Avoid or modify if: you are pregnant; use a supported seated hip opener instead.
- **easier**: `knees-to-chest`, `reclined-bound-angle`
- **harder**: `happy-baby`
- **keyframes**:
  1. 2 s — Start: lying supine, knees bent about 90°, both feet flat and hip-width; arms beside torso, gaze toward ceiling.
  2. 4 s — Entry (exhale): lift right foot and place right ankle over the left thigh just above the left knee; flex right foot gently.
  3. 3 s — Entry: keep left foot on the mat and rest hands on the pelvis or beside the body; right knee opens outward without pressure.
  4. 8 s — Pose (continuous breathing): hold with head, shoulders, and back supported; weight on back and left foot; gaze toward ceiling. Optional harder version raises the left foot while hands support behind the left thigh.
  5. 4 s — Exit (inhale): uncross right ankle, return right foot beside left foot, and restore the starting position.
- **caution_flags**: `hip-load`, `knee-load`, `supine-pregnancy`
- **muscles_working**: Abductors, Hip Flexors, Tibialis
- **muscles_stretched**: Glutes, Abductors
- **wrong_form_variants**:
  - label: Hand pressing on knee
    source_mistake: Pressing on the crossed knee.
    animation: Place the right hand lightly on the inside of the crossed knee and move that knee outward only about 2–3 cm.
    correction: Let the crossed knee open on its own without pressing on it.
  - label: Head lifted
    source_mistake: Lifting the head or shoulders.
    animation: Raise the head about 3–5 cm while keeping the legs unchanged.
    correction: Relax your head and shoulders onto the mat.

- **text_only_mistakes**:
  - Resting the ankle directly on the kneecap.
- **summary**: A supine hip stretch with one ankle resting across the opposite thigh.
- **benefits**:
  - Gently stretches the outer hip and glutes.
  - Offers a floor-supported alternative to kneeling pigeon poses.

- **flashcard_key_info**:
  - front: Reclined Figure-Four Pose — Sūcīrandhrāsana (Sucirandhrasana)
  - back:
    - Cue: Rest one ankle across the opposite thigh, just above the knee.
    - Cue: Keep the crossed foot gently flexed.
    - Caution: Uncross if you feel pressure in your knee.

- **alt_text**: A figure lies on its back with the left foot on the floor and the right ankle resting across the left thigh just above the knee.


## 4. Safe beginner-flow pose list

Auto-generated beginner flows may use only these ids, with their default beginner versions:

`mountain-pose`, `childs-pose`, `cat-cow`, `downward-facing-dog`, `cobra-pose`, `warrior-i`, `warrior-ii`, `triangle-pose`, `standing-forward-fold`, `bridge-pose`, `easy-pose`, `savasana`, `tree-pose`, `tabletop`, `sphinx-pose`, `low-lunge`, `half-forward-fold`, `chair-pose`, `extended-side-angle`, `wide-legged-forward-fold`, `staff-pose`, `seated-forward-fold`, `bound-angle`, `seated-spinal-twist`, `head-to-knee`, `supine-twist`, `happy-baby`, `reclined-bound-angle`, `knees-to-chest`, `thread-the-needle`, `puppy-pose`, `locust-pose`, `reclined-hand-to-big-toe`, `reclined-figure-four`.

Exclude from auto-generated flows: `legs-up-the-wall` (mild inversion), `garland-pose` (difficulty 3 optional progression). These remain available as individual learning cards with their cautions.

If the user is pregnant or reports a relevant medical condition, remove or replace flagged poses rather than assuming clearance. If a user's medical status is unknown, do not infer medical clearance.

### Recommended starter set

Introduce these 10 poses in the order below. All are difficulty 1 and allowed in beginner flows. None of their default poses places the head below the heart. This is a learning order, not a flow: a generated flow must still follow the allowed-transitions table and sequencing rules. The home screen can introduce the first 5 initially and the remaining 5 afterward.

1. `mountain-pose`
2. `tabletop`
3. `cat-cow`
4. `tree-pose`
5. `warrior-ii`
6. `easy-pose`
7. `bound-angle`
8. `knees-to-chest`
9. `supine-twist`
10. `savasana`

### Props for 3D views

Model simple yoga props in v1. A block and a strap are the minimum because several default poses and modifications depend on visible support. Prefer also modeling a cushion or bolster, a stable chair, and a wall; folded blankets and cushions can reuse one simple bolster shape. Always keep the written modification alongside the visual. Props must themselves remain stable and must not intersect the body.

| Prop | Poses using it in the default animation or a beginner modification |
| --- | --- |
| Block | `childs-pose`, `triangle-pose`, `standing-forward-fold`, `half-forward-fold`, `wide-legged-forward-fold`, `bridge-pose`, `easy-pose`, `low-lunge`, `extended-side-angle`, `staff-pose`, `bound-angle`, `head-to-knee`, `puppy-pose`, `garland-pose` |
| Strap | `seated-forward-fold`, `head-to-knee`, `happy-baby`, `knees-to-chest`, `reclined-hand-to-big-toe`, `reclined-figure-four` |
| Bolster, cushion, pillow, or folded blanket | `childs-pose`, `cat-cow`, `easy-pose`, `savasana`, `tabletop`, `sphinx-pose`, `low-lunge`, `staff-pose`, `seated-forward-fold`, `bound-angle`, `seated-spinal-twist`, `head-to-knee`, `supine-twist`, `reclined-bound-angle`, `thread-the-needle`, `puppy-pose`, `garland-pose` |
| Chair | `mountain-pose`, `cat-cow`, `downward-facing-dog`, `warrior-i`, `warrior-ii`, `triangle-pose`, `tree-pose`, `standing-forward-fold`, `easy-pose`, `low-lunge`, `half-forward-fold`, `chair-pose`, `wide-legged-forward-fold`, `bound-angle`, `seated-spinal-twist`, `garland-pose` |
| Wall | `mountain-pose`, `downward-facing-dog`, `warrior-i`, `tree-pose`, `chair-pose`, `extended-side-angle`, `legs-up-the-wall` |

If a modification cannot yet be modeled, keep showing its full text. Do not animate a body resting on an invisible prop; show the prop or use another supported version.

## 5. Sequencing rules

The safety rules below override the allowed-transitions table. Use only transitions listed in the table; the table is directional.

1. **Warm up first.** Begin with 2–3 minutes of gentle movement. Cat-cow is the default; tabletop may precede it as a setup position. If kneeling is unsuitable, warm up in easy-pose or mountain-pose with gentle shoulder movements. Follow this overall order: warm-up → standing → kneeling/prone → seated → supine → savasana. The opening kneeling warm-up is the only exception to standing before floor work.
2. **Standing before seated.** Practice both sides of one-sided poses, returning to a neutral pose between sides.
3. **Counter backbends.** Follow cobra-pose, sphinx-pose, or locust-pose with childs-pose. Follow bridge-pose with knees-to-chest, lowering the hips to the mat first.
4. **Separate head-below-heart poses.** Never place two head-below-heart poses back to back. Between them, use an upright or neutral pose such as mountain-pose, tabletop, or easy-pose for at least 3 natural breaths. Child's Pose counts as head-below-heart when its flagged default version is used.
5. **Rise slowly.** After folds, move through a halfway position while continuing to breathe, then rise slowly. When getting up from lying down, roll onto one side and press up with the hands.
6. **Change levels safely.** Step between poses without jumping. To kneel from standing, place one hand on a stable chair and lower one knee at a time onto a padded mat; reverse this to stand. Move from tabletop to prone by lowering the hips and chest under control, and reverse slowly. Move from seated to supine by reclining onto the forearms and then the back.
7. **End with Savasana.** Use savasana once, as the final pose. Offer left-side-lying rest during pregnancy.
8. **Keep it short.** Aim for about 10–20 minutes. Typical practice holds are 3–5 natural breaths; head-below-heart holds are about 2–3 breaths. End or shorten any pose if breathing becomes strained.
9. **User safety filters.** Filter poses using reported conditions before generating a flow. If filtering removes a required counterpose, remove or replace the preceding pose too.
10. **Looping animations versus flows.** Individual clips loop back to their own starting position. During a flow, finish the exit and insert a separate slow transition when the next pose starts differently; never snap between clips.

### Allowed transitions

| From | May be followed by |
| --- | --- |
| `mountain-pose` | `childs-pose`, `cat-cow`, `warrior-i`, `warrior-ii`, `triangle-pose`, `standing-forward-fold`, `easy-pose`, `tree-pose`, `tabletop`, `low-lunge`, `half-forward-fold`, `chair-pose`, `extended-side-angle`, `wide-legged-forward-fold`, `staff-pose`, `seated-forward-fold`, `bound-angle`, `seated-spinal-twist`, `head-to-knee`, `thread-the-needle`, `puppy-pose` |
| `childs-pose` | `tabletop` |
| `cat-cow` | `tabletop` |
| `downward-facing-dog` | `tabletop` |
| `cobra-pose` | `childs-pose` |
| `warrior-i` | `mountain-pose` |
| `warrior-ii` | `mountain-pose` |
| `triangle-pose` | `mountain-pose` |
| `standing-forward-fold` | `mountain-pose` |
| `bridge-pose` | `knees-to-chest` |
| `easy-pose` | `bridge-pose`, `savasana`, `staff-pose`, `seated-forward-fold`, `bound-angle`, `seated-spinal-twist`, `head-to-knee`, `supine-twist`, `happy-baby`, `reclined-bound-angle`, `knees-to-chest`, `reclined-hand-to-big-toe`, `reclined-figure-four` |
| `savasana` | — (end) |
| `tree-pose` | `mountain-pose` |
| `tabletop` | `mountain-pose`, `childs-pose`, `cat-cow`, `downward-facing-dog`, `cobra-pose`, `easy-pose`, `sphinx-pose`, `low-lunge`, `staff-pose`, `seated-forward-fold`, `bound-angle`, `seated-spinal-twist`, `head-to-knee`, `thread-the-needle`, `puppy-pose`, `locust-pose` |
| `sphinx-pose` | `childs-pose` |
| `low-lunge` | `tabletop` |
| `half-forward-fold` | `mountain-pose` |
| `chair-pose` | `mountain-pose` |
| `extended-side-angle` | `mountain-pose` |
| `wide-legged-forward-fold` | `mountain-pose` |
| `staff-pose` | `bridge-pose`, `easy-pose`, `savasana`, `seated-forward-fold`, `bound-angle`, `seated-spinal-twist`, `head-to-knee`, `supine-twist`, `happy-baby`, `reclined-bound-angle`, `knees-to-chest`, `reclined-hand-to-big-toe`, `reclined-figure-four` |
| `seated-forward-fold` | `easy-pose`, `staff-pose` |
| `bound-angle` | `easy-pose`, `staff-pose` |
| `seated-spinal-twist` | `easy-pose`, `staff-pose` |
| `head-to-knee` | `easy-pose`, `staff-pose` |
| `supine-twist` | `savasana`, `knees-to-chest` |
| `happy-baby` | `savasana`, `knees-to-chest` |
| `reclined-bound-angle` | `savasana`, `knees-to-chest` |
| `knees-to-chest` | `bridge-pose`, `savasana`, `supine-twist`, `happy-baby`, `reclined-bound-angle`, `reclined-hand-to-big-toe`, `reclined-figure-four` |
| `thread-the-needle` | `tabletop` |
| `puppy-pose` | `tabletop` |
| `locust-pose` | `childs-pose` |
| `reclined-hand-to-big-toe` | `savasana`, `knees-to-chest` |
| `reclined-figure-four` | `savasana`, `knees-to-chest` |

The generator must also enforce overall phase order. For example, it must not return from the later seated or supine phases to standing poses. Neutral poses may be repeated as resets; otherwise, avoid repeating the same active pose except to practice the other side.

### Example sequence

`tabletop` → `cat-cow` → `tabletop` → `mountain-pose` → `warrior-ii` → `mountain-pose` → `warrior-i` → `mountain-pose` → `triangle-pose` → `mountain-pose` → `standing-forward-fold` → `mountain-pose` → `tree-pose` → `mountain-pose` → `tabletop` → `low-lunge` → `tabletop` → `sphinx-pose` → `childs-pose` → `tabletop` → `easy-pose` → `bound-angle` → `easy-pose` → `seated-spinal-twist` → `easy-pose` → `knees-to-chest` → `bridge-pose` → `knees-to-chest` → `supine-twist` → `knees-to-chest` → `savasana`

## 6. Animation safety review checklist

Review every default clip and every modification before publishing.

- [ ] **Stance and knees:** Knees track over the middle toes. In lunges and Warrior poses, the default front knee is stacked over the ankle and does not travel past the toes. Knees do not collapse inward or lock.
- [ ] **Joints:** No locked knees or elbows; hips and ankles remain in a natural position without forced twisting.
- [ ] **Hands and wrists:** Wrists are under shoulders in tabletop and similar poses; fingers spread. Weight is distributed steadily across the supporting surfaces.
- [ ] **Neck:** The neck stays neutral and in line with the spine, without cranking.
- [ ] **Forward folds:** Folds begin with a hip hinge. The default range favors bent knees and props over reaching the floor.
- [ ] **Backbends:** Backbends are low and evenly distributed, without concentrating the curve in the lower back. The head stays centered during Bridge Pose.
- [ ] **Twists:** Twists are gentle and are not forced with the arms.
- [ ] **Beginner range first:** The default clip shows the conservative beginner range before any deeper option.
- [ ] **Modifications:** At least one modification is visible or toggleable. Props remain stable, and contact with the floor and props is plausible.
- [ ] **Breathing:** Every movement and pose hold has continuous inhale/exhale labels. No label, icon, or timing cue indicates breath retention.
- [ ] **Timing:** Entry and exit are slow and controlled. Rising from folds takes at least 4 seconds and passes through a halfway position.
- [ ] **Caution badges:** All relevant badges appear on the card and animation, including heart/blood-pressure cautions for head-below-heart and arms-overhead options, and pregnancy cautions.
- [ ] **Excluded content:** No full inversions, full wheel, breath retention, forceful breathing, jumping transitions, or hot-yoga instruction.
- [ ] **Loop seam:** The last frame exactly matches the first in position, orientation, gaze, and props. Check several consecutive loops for pops, sliding feet, sudden acceleration, or an unsafe jerk.
- [ ] **Both sides:** Mirrored clips preserve alignment and prop placement.
- [ ] **Muscle highlights:** Working and stretched muscles match this file, glow on the intended side, and are clearly labeled on both bodies.
- [ ] **Wrong-form variants:** Each variant is mild and changes only the specified alignment. It displays "Don't do this — wrong form" in persistent text, together with the correction. Every variant is separately signed off on both the male and female bodies, as is every correct-form clip.
- [ ] **Floor contact and sinking:** On both bodies and throughout the whole clip, required body parts touch the floor or props; no body part sinks into the floor, props, or the body itself. Rigid feet do not penetrate the floor.
