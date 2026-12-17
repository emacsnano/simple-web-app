const http = require("node:http");
const { execFile } = require("node:child_process");
const { promisify } = require("node:util");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { createRequire } = require("node:module");

const execFileAsync = promisify(execFile);
const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.join(__dirname, "public");
const npmCli = process.env.npm_execpath;

function runNpm(args, options = {}) {
  if (!npmCli) {
    throw new Error("npm did not provide its CLI path. Start this app with `npm start`.");
  }

  return execFileAsync(process.execPath, [npmCli, ...args], {
    timeout: options.timeout || 15000,
    maxBuffer: 1024 * 1024,
    cwd: options.cwd || __dirname
  });
}

async function checkNpmVersion() {
  const { stdout } = await runNpm(["--version"]);
  const version = stdout.trim();
  if (!version) throw new Error("npm returned an empty version.");
  return version;
}

async function checkRegistry() {
  const { stdout } = await runNpm(["config", "get", "registry"]);
  const registry = stdout.trim();
  let url;

  try {
    url = new URL(registry);
  } catch {
    throw new Error(`npm returned an invalid registry URL: ${registry || "(empty)"}`);
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error(`npm returned an unsupported registry protocol: ${url.protocol}`);
  }

  return { registry: url.toString() };
}

async function checkLocalInstall() {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "npm-health-check-"));
  const fixtureDir = path.join(tempDir, "fixture");
  const projectDir = path.join(tempDir, "project");

  try {
    await fs.mkdir(fixtureDir);
    await fs.mkdir(projectDir);
    await fs.writeFile(
      path.join(projectDir, "package.json"),
      JSON.stringify({ private: true })
    );
    await fs.writeFile(
      path.join(fixtureDir, "package.json"),
      JSON.stringify({
        name: "npm-health-check-fixture",
        version: "1.0.0",
        main: "index.js"
      })
    );
    await fs.writeFile(
      path.join(fixtureDir, "index.js"),
      'module.exports = "npm-install-ok";\n'
    );

    await runNpm(
      [
        "install",
        "--prefix",
        projectDir,
        fixtureDir,
        "--no-save",
        "--ignore-scripts",
        "--no-audit",
        "--no-fund"
      ],
      { cwd: projectDir, timeout: 30000 }
    );

    const requireFromProject = createRequire(path.join(projectDir, "probe.js"));
    const result = requireFromProject("npm-health-check-fixture");
    if (result !== "npm-install-ok") {
      throw new Error("The installed test package did not return the expected result.");
    }
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true });
  }
}

async function runChecks() {
  const results = [];

  try {
    const version = await checkNpmVersion();
    results.push({ id: "cli", label: "npm command", status: "pass", detail: `npm ${version} responded successfully.` });
  } catch (error) {
    results.push({ id: "cli", label: "npm command", status: "fail", detail: error.message });
  }

  try {
    await checkLocalInstall();
    results.push({
      id: "install",
      label: "Package installation",
      status: "pass",
      detail: "Installed and loaded a local test package successfully."
    });
  } catch (error) {
    results.push({ id: "install", label: "Package installation", status: "fail", detail: error.message });
  }

  try {
    const { registry } = await checkRegistry();
    results.push({
      id: "registry",
      label: "Registry configuration",
      status: "pass",
      detail: `Configured registry: ${registry}`
    });
  } catch (error) {
    results.push({ id: "registry", label: "Registry configuration", status: "fail", detail: error.message });
  }

  try {
    const { stdout } = await runNpm(["ping"], { timeout: 10000 });
    results.push({
      id: "connection",
      label: "Registry connection",
      status: "pass",
      detail: stdout.trim() || "Successfully reached the configured npm registry."
    });
  } catch (error) {
    results.push({
      id: "connection",
      label: "Registry connection",
      status: "warning",
      detail: error.killed
        ? "The registry check timed out. Check your internet connection or registry settings."
        : (error.stderr || error.message).trim()
    });
  }

  return {
    nodeVersion: process.version,
    results,
    passed: results.filter((result) => result.status === "pass").length,
    failed: results.filter((result) => result.status === "fail").length,
    checkedAt: new Date().toISOString()
  };
}

async function serveFile(response, filePath, contentType) {
  try {
    const contents = await fs.readFile(filePath);
    response.writeHead(200, { "Content-Type": contentType });
    response.end(contents);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    response.writeHead(404);
    response.end("Not found");
  }
}

const server = http.createServer((request, response) => {
  handleRequest(request, response).catch((error) => {
    console.error("Request failed:", error);
    if (!response.headersSent) {
      response.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
    }
    response.end("Internal server error");
  });
});

function isLocalOrigin(origin) {
  try {
    const url = new URL(origin);
    return url.protocol === "http:" &&
      (url.hostname === "localhost" || url.hostname === "127.0.0.1") &&
      url.port === String(PORT);
  } catch {
    return false;
  }
}

async function handleRequest(request, response) {
  if (request.method === "POST" && request.url === "/api/diagnostics") {
    if (!isLocalOrigin(request.headers.origin)) {
      response.writeHead(403, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ error: "Diagnostics are only available from this local app." }));
      return;
    }

    try {
      const report = await runChecks();
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(JSON.stringify(report));
    } catch (error) {
      response.writeHead(500, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ error: error.message }));
    }
    return;
  }

  if (request.method !== "GET") {
    response.writeHead(405, { Allow: "GET" });
    response.end("Method not allowed");
    return;
  }

  const files = {
    "/": ["index.html", "text/html; charset=utf-8"],
    "/styles.css": ["styles.css", "text/css; charset=utf-8"],
    "/app.js": ["app.js", "text/javascript; charset=utf-8"]
  };
  const file = files[request.url];
  if (!file) {
    response.writeHead(404);
    response.end("Not found");
    return;
  }

  await serveFile(response, path.join(PUBLIC_DIR, file[0]), file[1]);
}

if (require.main === module) {
  server.listen(PORT, "127.0.0.1", () => {
    console.log(`npm health check is running at http://localhost:${PORT}`);
  });
}

module.exports = { checkLocalInstall, checkNpmVersion, checkRegistry, runChecks };
