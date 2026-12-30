// eslint-disable-next-line @typescript-eslint/no-var-requires
const { nextPreRelease, reservedTag } = require("../../scripts/release-version");

describe("versions of the pre-release channel", () => {
  const stable = ["v1.6.0", "v1.6.8", "v1.5.4", "0.9.10", "v1.6.0-rc.1"];

  it("uses the odd minor after the last stable version", () => {
    expect(nextPreRelease(stable)).toBe("1.7.0");
    expect(nextPreRelease([...stable, "pre-release-v1.7.0", "pre-release-v1.7.9"])).toBe("1.7.10");
    expect(nextPreRelease([...stable, "pre-release-v1.7.3", "v1.8.0"])).toBe("1.9.0");
    expect(nextPreRelease([...stable, "v1.7.0"])).toBe("1.9.0");
  });

  it("counts the numbers published under the old tag name", () => {
    expect(nextPreRelease([...stable, "beta-v1.7.3"])).toBe("1.7.4");
    expect(nextPreRelease([...stable, "beta-v1.7.3", "pre-release-v1.7.4"])).toBe("1.7.5");
  });

  it("reserves the minor of the pre-releases when main gets a feature", () => {
    const published = [...stable, "pre-release-v1.7.0"];
    expect(reservedTag(published, ["feat(server): x"])).toBe("v1.7.0");
    expect(reservedTag(published, ["fix: x", "docs: y"])).toBeUndefined();
    expect(reservedTag(stable, ["feat: x"])).toBeUndefined();
    expect(reservedTag([...published, "v1.8.0"], ["feat: x"])).toBeUndefined();
  });
});
