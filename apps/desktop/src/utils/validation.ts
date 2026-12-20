import { z } from "zod";

export const currentYear = new Date().getFullYear();

/** A whole number from a `valueAsNumber` input, with German messages for empty and out-of-range values. */
export const intIn = (min: number, max: number, what = "eine Zahl") =>
  z
    .number({ error: `Bitte ${what} eingeben` })
    .int("Bitte eine ganze Zahl eingeben")
    .min(min, `Mindestens ${min}`)
    .max(max, `Höchstens ${max}`);

export const money = z
  .number({ error: "Bitte einen Betrag eingeben" })
  .min(0, "Darf nicht negativ sein")
  .max(1000, "Höchstens 1000 €")
  .multipleOf(0.01, "Höchstens zwei Nachkommastellen");

export const text = (max: number) => z.string().trim().max(max, `Höchstens ${max} Zeichen`);
