import { render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ClientHeader from "./ClientHeader";
import Link from "next/link";
import { setLink } from "@codegouvfr/react-dsfr/link";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock("@/services/tracking", () => ({
  useTracking: vi.fn(),
  trackSearchEvent: vi.fn(),
}));

beforeEach(() => {
  setLink({ Link });
});

describe("site header", () => {
  it("renders the service name as text above the tagline", () => {
    render(<ClientHeader atcs={[]} />);
    expect(
      screen.getByText("Info Médicament", {
        selector: ".fr-header__service-title",
      }),
    ).toBeDefined();
    expect(
      screen.getByText(
        "La référence officielle sur les données des médicaments",
      ),
    ).toBeDefined();
  });

  it("prerenders the search field without reading the current route", () => {
    const html = renderToString(<ClientHeader atcs={[]} />);
    expect(html).toContain('id="fr-header-search-input"');
  });

  it("keeps the search field available after hydration", () => {
    render(<ClientHeader atcs={[]} />);
    expect(screen.getByRole("combobox").id).toBe("fr-header-search-input");
  });
});
