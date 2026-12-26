import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it } from "vitest";
import type { Sheet } from "@/bindings";
import type { SheetFormat } from "@/features/print/lib/sheetFormat";
import { useMatchSheets } from "@/features/print/hooks/useMatchSheets";
import { scoreSheetsQuery, sheetTemplatesQuery } from "@/queries";
import type { MatchDetails } from "@/types/db";

const sheet = (text: string): Sheet => ({
  title: text,
  width: 105,
  height: 148,
  elements: [{ kind: "text", text, size: 9, x: 5, y: 140, weight: "bold" }],
});
const match = (id: number) => ({ match: { id, match_type: "ko" }, sets: [] }) as unknown as MatchDetails;

let client: QueryClient;
beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
});

function Sheets({ matches, format }: { matches: (MatchDetails | undefined)[]; format: SheetFormat }) {
  const { sheets } = useMatchSheets(matches, format);
  return sheets ?? "none";
}
const render = (matches: (MatchDetails | undefined)[], format: SheetFormat) =>
  renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <Sheets matches={matches} format={format} />
    </QueryClientProvider>,
  );

describe("useMatchSheets", () => {
  it("has no A6 sheets before they are loaded, but A5 sheets at once", () => {
    expect(render([match(1)], "a6")).toBe("none");
    expect(render([undefined], "a6-single")).toBe("none");
    expect(render([match(1)], "a5")).toContain("Unterschrift");
  });

  it("puts every match on its own sheet, with empty ones in between", () => {
    client.setQueryData(sheetTemplatesQuery.queryKey, { blank: sheet("leer"), sample: sheet("Beispiel") });
    client.setQueryData(scoreSheetsQuery([2, 1]).queryKey, { 1: sheet("Spiel 1"), 2: sheet("Spiel 2") });
    expect(render([match(2), undefined, match(1)], "a6").match(/Spiel \d|leer/g)).toEqual([
      "Spiel 2",
      "leer",
      "Spiel 1",
    ]);
  });
});
