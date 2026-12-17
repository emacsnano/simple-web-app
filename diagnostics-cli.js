const fs = require("node:fs/promises");
const { runChecks } = require("./server");

function escapeMarkdown(value) {
  return String(value)
    .replace(/\|/g, "\\|")
    .replace(/\r?\n/g, " ");
}

async function main() {
  const report = await runChecks();
  const lines = [
    `Node.js: ${report.nodeVersion}`,
    "",
    "| Check | Result | Details |",
    "| --- | --- | --- |"
  ];

  for (const result of report.results) {
    const status = result.status.toUpperCase();
    console.log(`${status}: ${result.label} — ${result.detail}`);
    lines.push(
      `| ${escapeMarkdown(result.label)} | ${status} | ${escapeMarkdown(result.detail)} |`
    );
  }

  const summary = lines.join("\n") + "\n";
  if (process.env.GITHUB_STEP_SUMMARY) {
    await fs.appendFile(process.env.GITHUB_STEP_SUMMARY, summary);
  }

  if (report.failed > 0) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error("Could not complete npm diagnostics:", error);
  process.exitCode = 1;
});
