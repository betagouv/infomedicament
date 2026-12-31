import { expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import AdvancedSearchPanel from "./AdvancedSearchPanel";
import { initialAdvancedCriteria } from "@/utils/advancedSearch";

it("clears the criteria without submitting the previous draft", () => {
  const onSearch = vi.fn();
  render(
    <AdvancedSearchPanel
      initialCriteria={{ ...initialAdvancedCriteria, specialty: "Doliprane" }}
      onSearch={onSearch}
    />,
  );

  fireEvent.click(screen.getByRole("button", { name: "Effacer les critères" }));

  expect(onSearch.mock.calls).toEqual([[initialAdvancedCriteria]]);
  expect(
    screen
      .getAllByRole("textbox")
      .every((input) => (input as HTMLInputElement).value === ""),
  ).toBe(true);
});

it("validates an empty submission locally without navigating", () => {
  const onSearch = vi.fn();
  render(
    <AdvancedSearchPanel
      initialCriteria={initialAdvancedCriteria}
      onSearch={onSearch}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Rechercher" }));
  expect(screen.getByRole("alert").textContent).toContain(
    "au moins un critère",
  );
  expect(onSearch).not.toHaveBeenCalled();
});

it("submits only the criteria, without a submission marker", () => {
  const onSearch = vi.fn();
  const criteria = { ...initialAdvancedCriteria, specialty: "Doliprane" };
  render(
    <AdvancedSearchPanel initialCriteria={criteria} onSearch={onSearch} />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Rechercher" }));
  expect(onSearch.mock.calls).toEqual([[criteria]]);
});

it("exposes the specialty field as the keyboard search target", () => {
  render(
    <AdvancedSearchPanel
      initialCriteria={initialAdvancedCriteria}
      onSearch={vi.fn()}
    />,
  );
  const input = screen.getByRole("textbox", { name: "Nom de la spécialité" });
  expect(input.id).toBe("search");
  expect(screen.getByLabelText("Nom de la spécialité")).toBe(input);
});

it("offers labeled empty text fields with examples and no matching selectors", () => {
  const onSearch = vi.fn();
  render(
    <AdvancedSearchPanel
      initialCriteria={initialAdvancedCriteria}
      onSearch={onSearch}
    />,
  );
  const fields = [
    ["Nom de la spécialité", "Ex. : Doliprane", "prane"],
    ["Substance active", "Ex. : paracétamol", "racétamol"],
    ["Laboratoire / titulaire", "Ex. : Sanofi", "anofi"],
  ];
  for (const [label, placeholder, value] of fields) {
    const input = screen.getByRole("textbox", {
      name: label,
    }) as HTMLInputElement;
    expect(screen.getByLabelText(label)).toBe(input);
    expect(input.value).toBe("");
    expect(input.placeholder).toBe(placeholder);
    fireEvent.change(input, { target: { value } });
  }
  expect(screen.queryByRole("combobox", { name: /Correspondance/ })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Rechercher" }));
  expect(onSearch).toHaveBeenCalledWith({
    ...initialAdvancedCriteria,
    specialty: "prane",
    substance: "racétamol",
    holder: "anofi",
  });
});
