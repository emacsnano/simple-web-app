# npm health check

A small local dashboard for checking whether npm is installed and working. It uses only Node.js built-ins; there are no project dependencies to install.

## Run it

From this folder, run:

```sh
npm start
```

Open [http://localhost:3000](http://localhost:3000) and select **Run checks**. The checks verify that npm responds, install and load a local test package in a temporary folder, and validate the configured registry URL. The optional registry connection check requires internet access.

Run the automated checks with:

```sh
npm test
```

## Run diagnostics in GitHub Actions

The workflow in `.github/workflows/npm-diagnostics.yml` runs the same checks on a GitHub-hosted Ubuntu runner for pushes, pull requests, or manual runs. Its results appear in the Actions log and job summary. These describe GitHub's runner, not your personal computer.

To print the diagnostics in any terminal where this project is running:

```sh
npm run diagnose
```
