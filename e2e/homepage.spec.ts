import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem("greetingModal", String(Date.now()));
  });
});

test("homepage renders the main search experience", async ({ page }) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", {
      name: /informations claires, précises et officielles/i,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("combobox", { name: /que cherchez-vous/i }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Vos questions" }),
  ).toBeVisible();
});

test("searching a medicament from autocomplete opens its detail page", async ({
  page,
}) => {
  await page.goto("/");

  const searchInput = page.getByRole("combobox", {
    name: /que cherchez-vous/i,
  });
  await searchInput.click();
  await searchInput.pressSequentially("Dolipran");

  await page
    .getByRole("option", { name: "Doliprane 1000 mg, comprimé", exact: true })
    .click();

  await expect(page).toHaveURL(
    /\/medicaments\/doliprane-1000-mg-comprime-60234100$/,
  );
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Doliprane 1000 mg, comprimé",
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.getByText("Notice complète")).toBeVisible();
});

test("the header can start a search from home and refine it on the results page", async ({
  page,
}) => {
  await page.goto("/");
  const search = page.getByRole("banner").getByRole("combobox");
  for (const term of ["doliprane", "doliprane 500"]) {
    await search.fill(term);
    await search.press("Enter");
    await expect(page).toHaveURL(
      (url) =>
        url.pathname === "/rechercher" && url.searchParams.get("s") === term,
    );
    await expect(page.getByRole("main").getByRole("combobox")).toHaveValue(
      term,
    );
  }
});
