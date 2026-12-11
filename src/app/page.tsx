import { MeadowWorkspace } from "@/components/garden/MeadowWorkspace";

/**
 * `/` — the Living Meadow. The <h1> is the storybook plaque inside the meadow hero
 * (`<IllustratedWorldHero titleAs="h1">`), rendered by MeadowWorkspace.
 * Fixtures are switched only via confirmed POST /api/gate actions (never on GET).
 */
export default function MeadowPage() {
  return (
    <main className="garden-page meadow-page">
      <MeadowWorkspace />
    </main>
  );
}
