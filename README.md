# npm Health Check

A small, dependency-free dashboard that verifies whether Node.js and npm are working correctly on the local machine.

The app runs four practical diagnostics:

- Confirms that the npm CLI starts and reports a version.
- Installs and loads a temporary local package to test npm's package installation behavior.
- Reads npm's configured registry and validates that it is an HTTP or HTTPS URL.
- Optionally pings the configured registry to check network connectivity.

Each result is displayed in the browser with clear pass, fail, warning, and running states. The same diagnostics can also be printed to a terminal or recorded in a GitHub Actions job summary.

## Features

- Local web dashboard with responsive desktop and mobile layouts
- Node.js and npm version reporting
- Local package installation test using an automatically generated fixture
- npm registry URL validation
- Optional registry connectivity test
- No third-party runtime dependencies
- Terminal diagnostics command
- Automated tests using Node.js's built-in test runner
- GitHub Actions workflow for push, pull request, and manual runs

## How It Works

The application uses Node.js built-in modules only:

1. `npm start` launches `server.js`.
2. The server listens on `127.0.0.1:3000` and serves the static files from `public/`.
3. Clicking **Run checks** sends a request to `/api/diagnostics`.
4. The server invokes the npm CLI through Node.js's process API.
5. The browser updates the diagnostic cards and summary from the returned JSON report.

The server also blocks diagnostic API requests unless the request Origin is from the local application. Static files are not served for unknown routes.

### Diagnostic Checks

| Check | What It Tests | Result Type |
| --- | --- | --- |
| npm command | Runs `npm --version` and requires a non-empty semantic version. | Pass or fail |
| Package installation | Creates temporary files and installs a local fixture with npm, then loads it through Node.js. | Pass or fail |
| Registry configuration | Runs `npm config get registry` and verifies the result is a valid HTTP or HTTPS URL. | Pass or fail |
| Registry connection | Runs `npm ping` against the configured registry. | Pass or warning |

The package installation test never changes the app's own dependencies or installs a package globally. It uses a temporary directory that is removed after the check, including if a check fails.

The registry connection check is considered optional: if it is offline or times out, the app reports a warning rather than an essential failure.

## Prerequisites

- Node.js 18 or newer
- npm, available on your system `PATH`

The app is intended to run from npm so it can access npm's CLI path. The project has no dependencies in `package.json`, so `npm install` is not required.

## Running the App

Clone the repository and enter the project directory:

```sh
git clone https://github.com/emacsnano/simple-web-app.git
cd simple-web-app
```

Start the local server:

```sh
npm start
```

Then open:

```text
http://localhost:3000
```

Click **Run checks** to run the diagnostics. The app is only available on the local machine through `127.0.0.1`.

To choose another port:

```sh
# macOS/Linux
PORT=4000 npm start

# Windows PowerShell
$env:PORT=4000; npm start
```

If you change the port, update it when opening the app at `http://localhost:4000`.

## Running Diagnostics in the Terminal

Print the same core report to the terminal:

```sh
npm run diagnose
```

Example output:

```text
PASS: npm command - npm 11.x.x responded successfully.
PASS: Package installation - Installed and loaded a local test package successfully.
PASS: Registry configuration - Configured registry: https://registry.npmjs.org/
PASS: Registry connection - Successfully reached the configured npm registry.
```

The command exits with a non-zero status if one or more essential checks fail.

When `GITHUB_STEP_SUMMARY` is available, `npm run diagnose` also appends a Markdown table to the GitHub Actions job summary.

## Running Tests

Run the built-in Node.js test suite:

```sh
npm test
```

The tests cover:

- npm CLI version detection
- local package installation and module loading
- registry configuration URL validation

The test suite invokes npm and may need npm to be available on the system `PATH`.

## GitHub Actions

The workflow in [`.github/workflows/npm-diagnostics.yml`](.github/workflows/npm-diagnostics.yml):

- Runs on pushes, pull requests, and manual workflow dispatches
- Uses Ubuntu
- Installs Node.js 24
- Checks out the repository
- Runs `npm run diagnose`
- Adds the detailed diagnostic table to the Actions job summary

GitHub Actions results describe the hosted runner environment, not the user's personal computer.

## Project Structure

```text
.
├── .github/
│   └── workflows/
│       └── npm-diagnostics.yml  # GitHub Actions diagnostic workflow
├── public/
│   ├── index.html               # Dashboard markup
│   ├── app.js                   # Browser interaction and report rendering
│   └── styles.css               # Responsive application styles
├── test/
│   └── diagnostics.test.js      # Built-in Node.js tests
├── diagnostics-cli.js           # Terminal and CI diagnostic runner
├── server.js                    # HTTP server and diagnostic implementation
├── package.json                 # npm scripts and project metadata
└── README.md
```

## API

### `POST /api/diagnostics`

Runs all diagnostics and returns a JSON report.

Example response shape:

```json
{
  "nodeVersion": "v24.0.0",
  "passed": 3,
  "failed": 0,
  "checkedAt": "2026-12-17T13:38:07.223Z",
  "results": [
    {
      "id": "cli",
      "label": "npm command",
      "status": "pass",
      "detail": "npm 11.x.x responded successfully."
    }
  ]
}
```

Possible status values are:

- `pass` - the check succeeded
- `fail` - an essential check failed
- `warning` - the optional registry connection check did not complete

The endpoint only accepts requests with an Origin matching `http://localhost:<port>` or `http://127.0.0.1:<port>`.

## Troubleshooting

### `npm did not provide its CLI path`

Start the app with `npm start`, rather than directly with `node server.js`, so npm provides `npm_execpath`.

### npm command check fails

Verify npm is available:

```sh
npm --version
```

If this also fails, reinstall or repair Node.js/npm and ensure their executable paths are in `PATH`.

### Package installation check fails

Confirm that npm can create directories and execute local package operations. File-permission restrictions, package manager configuration, or security software can interfere with the check.

### Registry configuration check fails

Inspect npm's registry setting:

```sh
npm config get registry
```

The value should be a valid HTTP or HTTPS URL.

### Registry connection check is a warning

The warning may mean the computer is offline, the configured registry is unreachable, an HTTP proxy is misconfigured, or the request exceeded its timeout. The warning does not indicate that npm itself is broken.

## Security and Privacy

- Diagnostics run locally on the host that starts the app.
- No credentials or registry authentication values are displayed or stored.
- The local package fixture is removed after each installation test.
- The app makes no third-party API calls other than the npm registry checks performed by npm itself.
- It starts on loopback only and is not exposed externally by default.

## License

No license has currently been added to this repository. Copyright terms should be clarified before reuse or redistribution.
