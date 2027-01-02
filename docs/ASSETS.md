# Assets

Source and license of every font, icon, image, model, and clip that the site ships. The full notices are on the
`/licenses` page (`src/pages/LicensesPage.tsx`).

| Asset | Source | License |
| --- | --- | --- |
| Fraunces | `@fontsource-variable/fraunces` | SIL Open Font License 1.1 |
| Nunito Sans | `@fontsource-variable/nunito-sans` | SIL Open Font License 1.1 |
| Icons | `lucide-react` | ISC, some icons MIT (Feather) |
| Male and female bodies, `public/data/rigs/` | TalktoFit 3D Exercises, commit `8fc05f3660be8f147a9da154aa6e653af374ee83`, unchanged. The `-spine-` bodies are the same with three more joints in the spine, made by `tools/talktofit/yoga/spine.py`. The `-hold-` bodies have closed hands, made by `tools/talktofit/yoga/grasp.py` | MIT, Copyright (c) 2026 Mustafa Cihat Aykaş |
| Their skins, `public/data/skins/` | same | same |
| 3D player, `src/vendor/talktofit/player/` | same, with the patches in its [README](../src/vendor/talktofit/README.md) | same |
| Motion clips, `review/data/clips/` and, once approved, `public/data/clips/` | made in this project by `tools/talktofit/yoga/` with the solver below, from Wanda's text; see [ASSET-PIPELINE.md](ASSET-PIPELINE.md) | this project; the muscle areas and the solver are TalktoFit's, MIT |
| Pictures of the poses, `review/poses/` and, once approved, `public/poses/` | drawn from those clips and TalktoFit's bodies with its player (`npm run review:render`) | same |
| Props in the clips | plain shapes in `tools/talktofit/yoga/props.py` | this project |
| Three.js | `three` | MIT |

The full TalktoFit notice is in [src/vendor/talktofit/LICENSE](../src/vendor/talktofit/LICENSE), and where its bodies come
from in [PROVENANCE.md](../src/vendor/talktofit/PROVENANCE.md).

Used to make the clips, and not shipped: TalktoFit's motion solver, `tools/talktofit/motions/`, from the same commit, unchanged,
with its [LICENSE](../tools/talktofit/LICENSE) (MIT); and NumPy (BSD-3-Clause).

The test clips and pictures in `fixtures/` are also made from TalktoFit motions. They do not ship.
