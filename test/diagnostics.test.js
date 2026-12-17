const test = require("node:test");
const assert = require("node:assert/strict");
const { checkLocalInstall, checkNpmVersion, checkRegistry } = require("../server");

test("npm CLI reports a version", async () => {
  const version = await checkNpmVersion();
  assert.match(version, /^\d+\.\d+\.\d+/);
});

test("npm installs and Node loads a local package", async () => {
  await assert.doesNotReject(checkLocalInstall());
});

test("npm has a valid registry configured", async () => {
  const { registry } = await checkRegistry();
  assert.match(registry, /^https?:\/\//);
});
