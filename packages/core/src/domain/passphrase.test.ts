import { describe, expect, it } from "vitest";
import { checkNewPassphrase } from "./passphrase";

describe("new backup passphrase rule", () => {
  it("accepts 12+ characters typed the same twice", () => {
    expect(checkNewPassphrase("correct horse battery staple test", "correct horse battery staple test")).toBeNull();
    expect(checkNewPassphrase("abcdefghijkl", "abcdefghijkl")).toBeNull();
  });

  it.each([
    ["", "too-short"],
    ["abcdefghijk", "too-short"],
    ["aaaaaaaaaaaaaaaa", "one-character"],
  ])("rejects %j as %s", (passphrase, problem) => {
    expect(checkNewPassphrase(passphrase, passphrase)).toBe(problem);
  });

  it("counts an emoji as one character", () => {
    expect(checkNewPassphrase("🔒🔒🔒🔒🔒🔒abcde", "🔒🔒🔒🔒🔒🔒abcde")).toBe("too-short");
  });

  it("rejects a confirmation that does not match", () => {
    expect(checkNewPassphrase("correct horse battery", "correct horse batterY")).toBe("mismatch");
  });

  it("rejects more than 1024 characters", () => {
    const long = "ab".repeat(513);
    expect(checkNewPassphrase(long, long)).toBe("too-long");
  });
});
