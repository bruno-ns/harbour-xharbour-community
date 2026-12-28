// Version numbers of the two channels of the Marketplace, which accepts only
// `major.minor.patch`: an odd minor is a pre-release (beta), published from
// `staging`; stable versions come from `main`.
//
//   node scripts/release-version.js beta      prints the next beta version
//   node scripts/release-version.js reserve   prints the tag to create on `main`
//                                             before semantic-release, if any
const { execFileSync } = require("child_process");

const STABLE_TAG = /^v(\d+)\.(\d+)\.(\d+)$/;
const BETA_TAG = /^beta-v(\d+)\.(\d+)\.(\d+)$/;

const versions = (tags, pattern) =>
  tags
    .map((tag) => pattern.exec(tag))
    .filter(Boolean)
    .map((m) => m.slice(1).map(Number));

const compare = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

function lastStable(tags) {
  const found = versions(tags, STABLE_TAG).sort(compare).pop();
  if (!found) throw new Error("No stable tag (vX.Y.Z) found");
  return found;
}

/** The next beta: the odd minor after the last stable version. */
function nextBeta(tags) {
  const [major, stableMinor] = lastStable(tags);
  const minor = stableMinor + (stableMinor % 2 === 0 ? 1 : 2);
  const patches = versions(tags, BETA_TAG)
    .filter((v) => v[0] === major && v[1] === minor)
    .map((v) => v[2]);
  return `${major}.${minor}.${patches.length ? Math.max(...patches) + 1 : 0}`;
}

/**
 * A new feature on `main` would take the minor that the betas already use
 * (1.6 -> 1.7). Returns the stable tag to create on the last release, so that
 * semantic-release goes to the next one (1.8), or undefined.
 */
function reservedTag(tags, subjects) {
  const [major, minor] = lastStable(tags);
  const hasFeature = subjects.some((s) => /^feat(\(.*\))?:/.test(s));
  const hasBeta = versions(tags, BETA_TAG).some(
    (v) => v[0] === major && v[1] === minor + 1,
  );
  return hasFeature && hasBeta ? `v${major}.${minor + 1}.0` : undefined;
}

module.exports = { nextBeta, reservedTag };

if (require.main === module) {
  const git = (...args) =>
    execFileSync("git", args, { encoding: "utf8" }).split("\n").filter(Boolean);
  const tags = git("tag", "--list");
  if (process.argv[2] === "beta") console.log(nextBeta(tags));
  else if (process.argv[2] === "reserve") {
    const stable = `v${lastStable(tags).join(".")}`;
    const tag = reservedTag(tags, git("log", "--format=%s", `${stable}..HEAD`));
    if (tag) console.log(`${tag} ${stable}`);
  } else {
    console.error("Usage: release-version.js beta|reserve");
    process.exit(1);
  }
}
