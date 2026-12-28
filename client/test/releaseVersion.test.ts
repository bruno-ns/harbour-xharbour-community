// eslint-disable-next-line @typescript-eslint/no-var-requires
const { nextBeta, reservedTag } = require("../../scripts/release-version");

describe("versions of the beta channel", () => {
  const stable = ["v1.6.0", "v1.6.8", "v1.5.4", "0.9.10", "v1.6.0-rc.1"];

  it("uses the odd minor after the last stable version", () => {
    expect(nextBeta(stable)).toBe("1.7.0");
    expect(nextBeta([...stable, "beta-v1.7.0", "beta-v1.7.9"])).toBe("1.7.10");
    expect(nextBeta([...stable, "beta-v1.7.3", "v1.8.0"])).toBe("1.9.0");
    expect(nextBeta([...stable, "v1.7.0"])).toBe("1.9.0");
  });

  it("reserves the minor of the betas when main gets a feature", () => {
    const beta = [...stable, "beta-v1.7.0"];
    expect(reservedTag(beta, ["feat(server): x"])).toBe("v1.7.0");
    expect(reservedTag(beta, ["fix: x", "docs: y"])).toBeUndefined();
    expect(reservedTag(stable, ["feat: x"])).toBeUndefined();
    expect(reservedTag([...beta, "v1.8.0"], ["feat: x"])).toBeUndefined();
  });
});
