import { createBrowserRouter, RouterProvider } from "react-router";
import { Layout } from "./Layout";
import { HomePage } from "./pages/HomePage";
import { LicensesPage } from "./pages/LicensesPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { PoseDetailPage, PosesPage, ProgressPage, StudyPage } from "./pages/placeholders";
import { SafetyPage } from "./pages/SafetyPage";
import { SettingsPage } from "./pages/SettingsPage";
import { SafetyGate } from "./Safety";

const router = createBrowserRouter([
  {
    Component: Layout,
    children: [
      { path: "/", Component: HomePage },
      { path: "/poses", Component: PosesPage },
      {
        Component: SafetyGate,
        children: [
          { path: "/poses/:poseId", Component: PoseDetailPage },
          { path: "/study", Component: StudyPage },
        ],
      },
      { path: "/progress", Component: ProgressPage },
      { path: "/settings", Component: SettingsPage },
      { path: "/safety", Component: SafetyPage },
      { path: "/licenses", Component: LicensesPage },
      { path: "*", Component: NotFoundPage },
    ],
  },
]);

export function App() {
  return <RouterProvider router={router} />;
}
