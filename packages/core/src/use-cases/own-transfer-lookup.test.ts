import { describe, expect, it, vi } from "vitest";
import { money } from "../domain/money";
import type { TransferCandidateSource } from "../ports/own-transfers";
import { createOwnTransferLookup } from "./own-transfer-lookup";

const candidates = [
  { id: "out", accountId: "a", date: "2026-12-01", amount: money(-100), categoryId: "transfers", categorySource: "rule" as const },
  { id: "in", accountId: "b", date: "2026-12-01", amount: money(100), categoryId: null, categorySource: null },
];

function setup() {
  const source = { candidates: vi.fn<TransferCandidateSource["candidates"]>(() => Promise.resolve(candidates)) };
  const history = { value: 1, revision: () => Promise.resolve(history.value) };
  return { source, history, lookup: createOwnTransferLookup({ source, history }) };
}

describe("own transfer lookup", () => {
  it("reads again only when the data changed", async () => {
    const { source, history, lookup } = setup();
    expect([...(await lookup.find()).keys()]).toEqual(["out", "in"]);
    await lookup.find();
    expect(source.candidates).toHaveBeenCalledTimes(1);
    history.value = 2;
    await lookup.find();
    expect(source.candidates).toHaveBeenCalledTimes(2);
  });

  it("tries again after a failed read", async () => {
    const { source, lookup } = setup();
    source.candidates.mockRejectedValueOnce(new Error("disk"));
    await expect(lookup.find()).rejects.toThrow("disk");
    expect((await lookup.find()).size).toBe(2);
  });
});
