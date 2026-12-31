import fraunces from "../../node_modules/@fontsource-variable/fraunces/LICENSE?raw";
import nunitoSans from "../../node_modules/@fontsource-variable/nunito-sans/LICENSE?raw";
import idb from "../../node_modules/idb/LICENSE?raw";
import lucide from "../../node_modules/lucide-react/LICENSE?raw";
import reactRouter from "../../node_modules/react-router/LICENSE.md?raw";
import react from "../../node_modules/react/LICENSE?raw";
import three from "../../node_modules/three/LICENSE?raw";
import { Page } from "../Page";
import talktofit from "../vendor/talktofit/LICENSE?raw";

// Notices of installed packages come from the packages themselves, so they always match the shipped version.
const OTHERS = [
  { name: "three.js", notice: three },
  { name: "React", notice: react },
  { name: "React Router", notice: reactRouter },
  { name: "idb", notice: idb },
  { name: "Lucide icons", notice: lucide },
  { name: "Fraunces font", notice: fraunces },
  { name: "Nunito Sans font", notice: nunitoSans },
];

export function LicensesPage() {
  return (
    <Page heading="Licenses" back={{ to: "/settings", label: "Settings" }} className="narrow">
      <h2>TalktoFit 3D Exercises</h2>
      <p>
        <a href="https://cihataykas.github.io/talktofit-3d-exercises/">Visit the TalktoFit 3D Exercises site</a>
      </p>
      <pre className="card">{talktofit}</pre>
      <h2>Other open-source software and fonts</h2>
      {OTHERS.map(({ name, notice }) => (
        <section key={name}>
          <h3>{name}</h3>
          <pre className="card">{notice}</pre>
        </section>
      ))}
    </Page>
  );
}
