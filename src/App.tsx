import { createBrowserRouter, RouterProvider } from "react-router";
import { Layout } from "./Layout";
import { HomePage } from "./pages/HomePage";
import { LicensesPage } from "./pages/LicensesPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { ProgressPage } from "./pages/ProgressPage";
import { PoseDetailPage } from "./pages/PoseDetailPage";
import { PosesPage } from "./pages/PosesPage";
import { SafetyPage } from "./pages/SafetyPage";
import { SettingsPage } from "./pages/SettingsPage";
import { StudyPage } from "./pages/StudyPage";
import { detailRoute, libraryRoute, progressRoute } from "./poses/content";
import { SafetyGate } from "./Safety";

const router = createBrowserRouter([
  {
    Component: Layout,
    children: [
      { path: "/", Component: HomePage },
      { path: "/poses", Component: PosesPage, ...libraryRoute },
      {
        Component: SafetyGate,
        children: [
          { path: "/poses/:poseId", Component: PoseDetailPage, ...detailRoute },
          { path: "/study", Component: StudyPage, ...detailRoute },
        ],
      },
      { path: "/progress", Component: ProgressPage, ...progressRoute },
      { path: "/settings", Component: SettingsPage },
      { path: "/safety", Component: SafetyPage },
      { path: "/licenses", Component: LicensesPage },
      { path: "*", Component: NotFoundPage },
    ],
  },
]);

export function App() {
  // The 3D view updates its controls many times a second. A transition would wait for a pause in that, so a slow phone
  // would stay on the page for seconds.
  return <RouterProvider router={router} useTransitions={false} />;
}
