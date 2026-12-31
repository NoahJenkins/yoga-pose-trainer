import { Page } from "../Page";
import { Disclaimer } from "../Safety";

export function SafetyPage() {
  return (
    <Page heading="Safety notes" className="narrow">
      <div className="card">
        <Disclaimer />
      </div>
    </Page>
  );
}
