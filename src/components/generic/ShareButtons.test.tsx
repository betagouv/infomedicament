import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import ShareButtons from "./ShareButtons";

vi.mock("@/services/tracking", () => ({ trackEvent: vi.fn() }));
afterEach(() => vi.restoreAllMocks());

it("copies the current URL after navigation, including query and hash", async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText },
  });
  window.history.replaceState({}, "", "/first");
  render(<ShareButtons pageName="Page" />);
  window.history.replaceState({}, "", "/second?search=a%26b#section");
  fireEvent.click(screen.getByRole("button", { name: "Copier le lien" }));
  expect(writeText).toHaveBeenCalledWith(window.location.href);
  expect(await screen.findByText("Lien copié")).not.toBeNull();
});

it("has no print button without print target", () => {
  render(<ShareButtons pageName="Page" />);
  expect(screen.queryByRole("button", { name: "Imprimer" })).toBeNull();
});

it("prints the target content with the print button, styled as the share buttons", () => {
  document.body.insertAdjacentHTML(
    "beforeend",
    '<div id="doc"><p>Contenu de la notice</p></div>',
  );
  render(
    <ShareButtons
      pageName="Page"
      print={{
        targetId: "doc",
        documentTitle: "Notice",
        trackingLabel: "Notice",
      }}
    />,
  );
  const button = screen.getByRole("button", { name: "Imprimer" });
  expect(button.className).toContain("fr-btn--print");

  fireEvent.click(button);

  expect(document.querySelector("iframe")?.getAttribute("srcdoc")).toContain(
    "Contenu de la notice",
  );
  expect((button as HTMLButtonElement).disabled).toBe(true);
  document
    .querySelectorAll("iframe, #doc")
    .forEach((element) => element.remove());
});

it("disables the print button with the share buttons", () => {
  render(
    <ShareButtons
      pageName="Page"
      disabled
      print={{
        targetId: "doc",
        documentTitle: "Notice",
        trackingLabel: "Notice",
      }}
    />,
  );
  expect(
    (screen.getByRole("button", { name: "Imprimer" }) as HTMLButtonElement)
      .disabled,
  ).toBe(true);
});

it("shares the current URL on WhatsApp, in a new window", () => {
  const open = vi.spyOn(window, "open").mockReturnValue(null);
  render(<ShareButtons pageName="Doliprane 1000 mg" />);
  window.history.replaceState({}, "", "/medicaments/doliprane#posologie");
  fireEvent.click(
    screen.getByRole("link", {
      name: "Partager sur WhatsApp - nouvelle fenêtre",
    }),
  );
  expect(open).toHaveBeenCalledWith(
    `https://wa.me/?text=${encodeURIComponent(
      `Doliprane 1000 mg - Info Médicament : ${window.location.href}`,
    )}`,
    "_blank",
    "noopener,noreferrer",
  );
});

it("disables the WhatsApp share without page name", () => {
  render(<ShareButtons />);
  const button = screen.getByRole("button", { name: "Partager sur WhatsApp" });
  expect((button as HTMLButtonElement).disabled).toBe(true);
});
