const button = document.querySelector("#run-button");
const buttonLabel = document.querySelector("#button-label");
const summaryIcon = document.querySelector("#summary-icon");
const summaryTitle = document.querySelector("#summary-title");
const summaryDetail = document.querySelector("#summary-detail");
const nodeVersion = document.querySelector("#node-version");
const checkCards = [...document.querySelectorAll(".check-card")];

function setCardState(id, state, detail) {
  const card = document.querySelector(`[data-check="${id}"]`);
  if (!card) return;
  card.dataset.state = state;
  card.querySelector("[data-status]").textContent =
    state === "pass" ? "Passed" :
    state === "fail" ? "Failed" :
    state === "warning" ? "Skipped" :
    state === "running" ? "Running" : "Waiting";
  if (detail) card.querySelector(".check-copy p").textContent = detail;
}

button.addEventListener("click", async () => {
  button.disabled = true;
  buttonLabel.textContent = "Checking…";
  summaryIcon.textContent = "…";
  summaryTitle.textContent = "Running diagnostics";
  summaryDetail.textContent = "Testing npm, package installation, and registry settings.";
  nodeVersion.textContent = "Checking Node.js…";
  checkCards.forEach((card) => setCardState(card.dataset.check, "running"));

  try {
    const response = await fetch("/api/diagnostics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}"
    });
    const report = await response.json();
    if (!response.ok) throw new Error(report.error || "The diagnostic request failed.");

    nodeVersion.textContent = `Node.js ${report.nodeVersion}`;
    report.results.forEach((result) => setCardState(result.id, result.status, result.detail));

    if (report.failed === 0) {
      summaryIcon.textContent = "✓";
      summaryTitle.textContent = "npm is working";
      summaryDetail.textContent =
        report.results.find((result) => result.id === "connection" && result.status === "warning")?.detail ||
        `All essential checks passed. Last checked ${new Date(report.checkedAt).toLocaleTimeString()}.`;
    } else {
      summaryIcon.textContent = "!";
      summaryTitle.textContent = "Some checks need attention";
      summaryDetail.textContent = `${report.failed} check${report.failed === 1 ? "" : "s"} failed. See the results below for details.`;
    }
  } catch (error) {
    summaryIcon.textContent = "!";
    summaryTitle.textContent = "Could not run diagnostics";
    summaryDetail.textContent = error.message;
    checkCards.forEach((card) => {
      if (card.dataset.state === "running") {
        setCardState(card.dataset.check, "fail", error.message);
      }
    });
  } finally {
    button.disabled = false;
    buttonLabel.textContent = "Run checks again";
  }
});
