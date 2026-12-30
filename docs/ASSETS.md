# Assets

Source and license of every font, icon, image, model, and clip that the site ships. The full notices are on the
`/licenses` page (`src/pages/LicensesPage.tsx`).

| Asset | Source | License |
| --- | --- | --- |
| Fraunces | `@fontsource-variable/fraunces` | SIL Open Font License 1.1 |
| Nunito Sans | `@fontsource-variable/nunito-sans` | SIL Open Font License 1.1 |
| Icons | `lucide-react` | ISC, some icons MIT (Feather) |
| Male and female bodies, `public/data/rigs/` | TalktoFit 3D Exercises, commit `8fc05f3660be8f147a9da154aa6e653af374ee83`, unchanged | MIT, Copyright (c) 2026 Mustafa Cihat Aykaş |
| Their skins, `public/data/skins/` | same | same |
| 3D player, `src/vendor/talktofit/player/` | same, with the patches in its [README](../src/vendor/talktofit/README.md) | same |
| Three.js | `three` | MIT |

The full TalktoFit notice is in [src/vendor/talktofit/LICENSE](../src/vendor/talktofit/LICENSE), and where its bodies come
from in [PROVENANCE.md](../src/vendor/talktofit/PROVENANCE.md).

The test clips and pictures in `fixtures/` are also made from TalktoFit motions. They do not ship.
