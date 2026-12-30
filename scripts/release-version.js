// Version numbers of the two channels of the Marketplace, which accepts only
// `major.minor.patch`: an odd minor is a pre-release, published from
// `staging`; stable versions come from `main`.
//
//   node scripts/release-version.js pre-release   prints the next pre-release version
//   node scripts/release-version.js reserve       prints the tag to create on `main`
//                                                 before semantic-release, if any
const { execFileSync } = require("child_process");

const STABLE_TAG = /^v(\d+)\.(\d+)\.(\d+)$/;
// "beta-v" tagged the first ones: their numbers are taken all the same
const PRE_RELEASE_TAG = /^(?:pre-release|beta)-v(\d+)\.(\d+)\.(\d+)$/;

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

/** The next pre-release: the odd minor after the last stable version. */
function nextPreRelease(tags) {
  const [major, stableMinor] = lastStable(tags);
  const minor = stableMinor + (stableMinor % 2 === 0 ? 1 : 2);
  const patches = versions(tags, PRE_RELEASE_TAG)
    .filter((v) => v[0] === major && v[1] === minor)
    .map((v) => v[2]);
  return `${major}.${minor}.${patches.length ? Math.max(...patches) + 1 : 0}`;
}

/**
 * A new feature on `main` would take the minor that the pre-releases already use
 * (1.6 -> 1.7). Returns the stable tag to create on the last release, so that
 * semantic-release goes to the next one (1.8), or undefined.
 */
function reservedTag(tags, subjects) {
  const [major, minor] = lastStable(tags);
  const hasFeature = subjects.some((s) => /^feat(\(.*\))?:/.test(s));
  const hasPreRelease = versions(tags, PRE_RELEASE_TAG).some(
    (v) => v[0] === major && v[1] === minor + 1,
  );
  return hasFeature && hasPreRelease ? `v${major}.${minor + 1}.0` : undefined;
}

module.exports = { nextPreRelease, reservedTag };

if (require.main === module) {
  const git = (...args) =>
    execFileSync("git", args, { encoding: "utf8" }).split("\n").filter(Boolean);
  const tags = git("tag", "--list");
  if (process.argv[2] === "pre-release") console.log(nextPreRelease(tags));
  else if (process.argv[2] === "reserve") {
    const stable = `v${lastStable(tags).join(".")}`;
    const tag = reservedTag(tags, git("log", "--format=%s", `${stable}..HEAD`));
    if (tag) console.log(`${tag} ${stable}`);
  } else {
    console.error("Usage: release-version.js pre-release|reserve");
    process.exit(1);
  }
}
