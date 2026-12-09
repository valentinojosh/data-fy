# Data-fy

Datafy is a full-stack Java, Spring Boot, and React application that turns Spotify listening data into artist, track, and genre rankings, listening-based recommendations, and listening-time estimates to promote intentional media consumption, time awareness, and constructive listening alternatives. Annual and daily estimates put the time commitment of listening habits into perspective, encouraging users to redirect some of that time toward learning, reflection, and other meaningful activities.

Datafy was built in 2023 and maintained on Google Cloud for over two years without experiencing downtime or operational issues. The original deployment has since been retired.

![Datafy Listening Summary with fictional account data, annual and daily estimates, a semicircular gauge, constructive alternatives, and dashboard controls](docs/images/data-fy-listening-summary.png)

[Run the credential-free local demonstration](#local-demonstration)

## What it does

- The retained Spotify integration uses authorization-code OAuth with the `user-top-read` and `user-read-recently-played` scopes. It requests up to five top artists and tracks per affinity range. The dashboard labels these ranges **4 weeks**, **6 months**, and **1 year**.
- Genre scores combine long-term top artists and recently played artists. Each genre occurrence contributes 8 points from the long-term artist set or 4 from the recent artist set. The dashboard plots up to six genres in a polar-area chart. Equal scores sort alphabetically.
- The recommendation pipeline deduplicates up to five short-term top track IDs, requests up to five recommendations, and enriches the returned IDs with full track metadata.
- The Listening Summary presents annual minutes and hours, an estimated daily average, top artists, and listening-based recommendations. The fictional demonstration also offers three constructive alternatives and shows how the dashboard handles sparse, empty, and partially unavailable data.

The local demonstration exercises the same ranking, enrichment, and estimate pipeline as the retained integration using deterministic fictional inputs. Live Spotify routes require an explicit opt-in outside demo mode.

## Interface

The screenshots show the application’s desktop and mobile interfaces using fictional account data. The responsive dashboard adapts interactive visualizations, artist and track rankings, listening-time estimates, recommendations, and data-selection controls to different screen sizes.

<p align="center">
  <img src="docs/images/data-fy-mobile-dashboard.png" width="280" alt="Datafy mobile genre chart and Customize controls with fictional account data">
</p>

[Genre chart](docs/images/data-fy-top-genres.png) · [Artist rankings](docs/images/data-fy-top-artists.png) · [Track rankings](docs/images/data-fy-top-tracks.png) · [Access recovery](docs/images/data-fy-oauth-error.png)

## Architecture

```mermaid
flowchart LR
    LiveUI["React client · Spotify mode"]
    DemoUI["React client · fictional demo"]
    API["Spring Boot REST API"]
    Aggregate["ListeningDashboard"]
    Adapter["SpotifyListeningSource"]
    Fixtures["DemoListeningSource"]
    Spotify["Spotify Web API"]
    Credentials["Profile-specific secret provider"]
    Logic["Genre ranking, track enrichment, listening estimate"]
    Response["SpotifyData JSON"]
    Storage["Browser localStorage · Spotify access token"]

    LiveUI -->|"Authorization code or bearer token"| API
    LiveUI --> Storage
    DemoUI -->|"Same-origin fictional data request"| API
    API -->|"OAuth authorization and token exchange"| Spotify
    Credentials -->|"Live Spotify client only"| API
    API --> Aggregate
    Aggregate -->|"Live reads"| Adapter
    Adapter --> Spotify
    Aggregate -->|"Fictional reads"| Fixtures
    Aggregate --> Logic
    Logic --> Response
    Response --> LiveUI
    Response --> DemoUI
```

Spring Boot holds no user database or server-side login session. In the retained integration, React stores the access token in browser `localStorage` and sends it as a bearer token. The current dashboard holds the aggregate response in React state. The fictional demo uses page state and same-origin routes without persistent tokens or saved dashboard responses.

`ListeningSource` defines the upstream reads for a single dashboard. Its Spotify adapter and fictional implementation feed the same `ListeningDashboard`, which returns one `SpotifyData` object containing ranks, genre scores, recommendations, and estimate status. The dashboard submits the paged estimate to a two-worker executor while the request thread gathers the other sections. Spring shuts down the executor when the bean is destroyed. Caffeine caches Google Secret Manager reads in the historical production configuration. User listening responses stay outside that cache.

### API boundary

| Method | Route | Mode | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/login` | Enabled Spotify integration | Returns the authorization URL for the browser to open. |
| `POST` | `/api/token` | Enabled Spotify integration | Accepts an authorization `code` and returns an access token. |
| `GET` | `/api/data` | Enabled Spotify integration | Uses a bearer access token to return the consolidated dashboard. |
| `GET` | `/api/demo/{scenario}/data` | Demo | Returns a fictional dashboard without caching and rejects any `Authorization` header. |
| `GET` | `/demo-art/{index}.svg` | Demo | Serves locally generated geometric artwork. |

The Spotify routes require `datafy.spotify-live-enabled=true` and are excluded under the `demo` profile. The OAuth callback is a React route. It sends the authorization code to `/api/token` and uses the returned token for subsequent dashboard requests.

## Engineering highlights

- **Bounded concurrent processing.** Offset-based paging limits the estimate to 350 tracks. The request thread assembles the rest of the dashboard while the estimator runs, with a bounded wait for its result.
- **Analytical transformations.** Recent play records and long-term affinity ranks feed weighted genre scores. Short-term track IDs seed recommendations, which are then enriched with catalog metadata.
- **Independent failure handling.** The API can return successful dashboard sections when another section is unavailable. React distinguishes empty sections, failed requests, and expired or denied access, with retry and recovery navigation.
- **Environment-specific operation.** Spring profiles select local, container, and historical cloud credential providers. CORS, OAuth callback, and error-redirect origins are configurable, and the credential-free demo uses a loopback-only runtime.
- **Reproducible verification.** Java and React test suites exercise API contracts and presentation. The Windows demo checks source and artifact fingerprints, and Playwright checks the running application and captures privacy-safe views.

## Technology

| Area | Technology |
| --- | --- |
| Backend | Java 17, Spring Boot 3, Maven Wrapper, Spotify Web API Java SDK 7.3 |
| Frontend | React 18, React Router, Axios, Bootstrap, React Bootstrap, ApexCharts, Create React App |
| Configuration and deployment | dotenv-java, Caffeine, Docker, retained Google Cloud Secret Manager and App Engine Standard configuration, Netlify SPA routing |
| Verification | Spring Boot Test, JUnit, Mockito, Jest, Playwright with Microsoft Edge |

## Repository layout

```text
pom.xml, .mvn/, mvnw*                Maven build and wrapper
src/main/java/                       Spring API, providers, dashboard and estimator
src/main/resources/                  Spring settings and configuration metadata
src/main/ui/                         React client, npm manifests and frontend tests
src/main/ui/.env.example             Example browser API URL
src/main/ui/public/_redirects        Netlify SPA routing
src/test/                            Backend tests and test configuration
scripts/                             Windows demo preparation, launch and browser checks
docs/images/                         Fictional demonstration screenshots
Dockerfile, src/main/ui/Dockerfile   Backend and React development containers
app.yaml, src/main/appengine/        Historical App Engine configuration
.github/workflows/ci.yml             CI configuration
```

## Running locally

### Prerequisites

Use JDK 17 and Node.js 22 with npm for ordinary development. Node.js 22 matches the frontend container and CI. The Windows demo preparation supports Node.js 22 or 24. Use the checked-in Maven Wrapper, or a compatible installed Maven where appropriate. Docker is needed only for the container workflows. Obtain Spotify application configuration only if separately evaluating the retained integration.

### Backend development

From the repository root, run the Spring Boot development server.

```bash
./mvnw spring-boot:run
```

On Windows PowerShell:

```powershell
.\mvnw.cmd spring-boot:run
```

Spring defaults to the `development` profile. Use `http://127.0.0.1:8080` as the local API base URL. The ordinary server starts without Spotify credentials and leaves the Spotify routes disabled by default.

### Frontend development

In a separate terminal, set the backend URL for React. Use the value from `src/main/ui/.env.example` in `src/main/ui/.env.local`, or set `REACT_APP_URL=http://127.0.0.1:8080` in that terminal. Run these commands from the repository root. Keep `REACT_APP_DEMO` unset or `false` for the ordinary frontend.

```bash
cd src/main/ui
npm ci
HOST=127.0.0.1 npm start
```

On Windows PowerShell:

```powershell
Set-Location src/main/ui
npm.cmd ci
$env:HOST = '127.0.0.1'
npm.cmd start
```

Open [http://127.0.0.1:3000/](http://127.0.0.1:3000/). If the host or port changes, align the browser origin, `CORS_ORIGIN`, and `FRONTEND_ORIGIN`. When evaluating the retained integration, also update the registered callback and `SPOTIFY_REDIRECT_URI`. Use the [local demonstration](#local-demonstration) to explore the dashboard without enabling the sign-in flow.

## Docker

### Backend container

The root Dockerfile uses Java 17 for both build and runtime. The build stage runs Maven `clean package` with tests, and the runtime image starts the packaged JAR with the `docker` profile. From the repository root:

```bash
docker build -t data-fy-api .
docker run --rm -p 127.0.0.1:8080:8080 data-fy-api
```

Add `--env-file .env` to the run command when supplying process configuration from a private local file. Supplying credentials leaves the live routes disabled unless the opt-in property is set separately.

### Frontend development container

The frontend Dockerfile uses Node.js 22, runs `npm ci`, and starts the React development server on port 3000. The checked-in frontend `.dockerignore` excludes both npm manifests, so a direct build from `src/main/ui` omits files required by `COPY`. From the repository root in a Bash-compatible shell, pass a tar context containing the required files to the existing Dockerfile. [Docker build contexts](https://docs.docker.com/build/concepts/context/)

```bash
tar -C src/main/ui -cf - Dockerfile package.json package-lock.json public src |
  docker build -t data-fy-ui -
docker run --rm -p 127.0.0.1:3000:3000 \
  -e REACT_APP_URL=http://127.0.0.1:8080 data-fy-ui
```

The browser uses the host-published backend port. These container commands were reconciled against the checked-in files. Neither image was built or run during this documentation review.

## Configuration

| Setting | Applies to | Behavior |
| --- | --- | --- |
| `CLIENT_ID` | Enabled Spotify integration | Spring reads it from the backend process environment. |
| `CLIENT_SECRET` | Enabled Spotify integration | The selected profile resolves the secret. Keep credentials in private local configuration. |
| `SPOTIFY_REDIRECT_URI` | Enabled Spotify integration | Defaults to `http://127.0.0.1:3000/auth-callback`. The registered callback must match exactly. |
| `CORS_ORIGIN` | Spotify API | The allowed browser origin defaults to `http://127.0.0.1:3000`. |
| `FRONTEND_ORIGIN` | Ordinary backend | The error redirect target defaults to the same value as the `CORS_ORIGIN` environment setting. |
| `REACT_APP_URL` | Ordinary React client | Backend base URL. The frontend example uses `http://127.0.0.1:8080`. |
| `REACT_APP_DEMO` | React client | The value `true` selects the synthetic UI at build time. The ordinary build leaves it unset or sets it to `false`. |
| `INLINE_RUNTIME_CHUNK` | Synthetic production build | The demo preparer sets it to `false` to keep the runtime in a same-origin script file under the demo content policy. |
| `datafy.spotify-live-enabled` | Ordinary Spring backend | Explicit opt-in outside demo mode. It is disabled by default. Spring's canonical environment-variable spelling is `DATAFY_SPOTIFYLIVEENABLED`. |
| `SPRING_PROFILES_ACTIVE` | Spring backend | Selects an explicit profile. The ordinary default is `development`, the backend image selects `docker`, and the demo launcher selects `demo`. |

In `development`, the local provider uses dotenv to read `CLIENT_SECRET` from the root `.env` when requested. Copying `.env.example` does not export values into Spring's process environment. Set `CLIENT_ID` and any callback or origin overrides in that environment. The `docker` provider reads the container environment. The historical `production` provider reads and caches the secret from Google Cloud Secret Manager. The `demo` profile excludes the Spotify client factory and these credential providers. [Spring Boot externalized configuration](https://docs.spring.io/spring-boot/3.5/reference/features/external-config.html)

For any separately reviewed live setup, use the explicit loopback IP consistently. Spotify's redirect rules permit HTTP for loopback IP literals and disallow `localhost` as the registered callback host. Live OAuth, account entitlements, recommendation access, and current data-use requirements remain unverified for Datafy. [Spotify redirect URI requirements](https://developer.spotify.com/personal/documentation/web-api/concepts/redirect_uri)

## Testing and builds

### Backend verification

The Java tests cover startup, mocked authorization-code exchange, bearer-token parsing, demo isolation, bounded pagination, aggregation, partial or unavailable sections, and estimator behavior. Verification also packages the Spring Boot JAR.

```bash
./mvnw verify
```

On Windows PowerShell:

```powershell
.\mvnw.cmd verify
```

### Frontend verification and ordinary build

Run from the repository root with `REACT_APP_DEMO` unset or `false`. If the ordinary build needs a specific API base URL, set `REACT_APP_URL` before building.

```bash
cd src/main/ui
npm ci
npm test -- --watchAll=false
npm run build
```

Use `npm.cmd` in Windows PowerShell if needed. The Jest suite covers dashboard responses, callback recovery, artwork links, gauge behavior, and daily-duration formatting. The ordinary build writes to `src/main/ui/build`. Demo preparation installs its dependencies in a separate build directory and produces a separately marked synthetic frontend.

The existing CI workflow is configured to run both test suites and application builds without a Spotify account.

## Local demonstration

### Windows quick start

Use JDK 17 and Node.js 22 or 24 with npm. Put Java on PATH or set `JAVA_HOME` to the JDK. From the repository root in PowerShell or Command Prompt:

```powershell
.\scripts\demo.cmd -Prepare
.\scripts\demo.cmd
```

Preparation verifies and packages the backend, installs locked frontend dependencies in an isolated directory, and builds the synthetic frontend. The first run may need access to the Maven and npm registries. Launch serves the verified output from `target/datafy-demo` on loopback. No Spotify account, application credentials, or cloud configuration is required.

Open [http://127.0.0.1:8765/](http://127.0.0.1:8765/) and choose **Open demonstration**. Stop the foreground server with Ctrl+C. If Windows asks to terminate the batch job, enter `Y`. Run preparation again when source or build inputs change. The launcher rejects stale or changed output and ordinary frontend builds. The command file sets the execution policy for its Windows PowerShell process only. Managed policies still apply.

If port 8765 is occupied, run `.\scripts\demo.cmd -Port 8766` and use that port in the browser. Pass `-Java` to select a Java executable, or `-Maven` during preparation to select an installed Maven. An explicit `-Jar` and `-Frontend` pair can launch a custom build. Build that frontend with `REACT_APP_DEMO=true` and `INLINE_RUNTIME_CHUNK=false`. The launcher checks the demo marker and backend before serving.

### Fictional account data

The scenario selector offers **Established**, **Sparse**, **Empty**, and **Partial failure**. The established account has 120 ranked tracks, enough to exercise multiple pages. The fictional catalog uses stable IDs, consistent artist and track relationships, distinct affinity-window rankings, and a fixed recent-play reference date. Its geometry-based artwork comes from the local server. The banner identifies the data as fictional, and the demo uses no Spotify account exports or credentials.

### Reproduce the screenshots

Install Playwright in a separate tool directory and use an installed Microsoft Edge browser. With Playwright resolvable by Node or `PLAYWRIGHT_PACKAGE` set to its installed module directory, launch the demo and run from the repository root:

```powershell
node .\scripts\demo-browser.cjs http://127.0.0.1:8765 ./target/demo-captures
```

The command checks the demo API, dashboard journeys, stable controls, and the rendered gauge. It saves screenshots of the full Listening Summary page, the desktop views, and the mobile layout. Use `--verify-only` to run the browser checks without saving images.

## Listening-estimate methodology

The backend sums catalog durations of up to 350 long-term ranked tracks, requests up to 50 tracks per page, converts the duration to minutes, and multiplies by 52. The heuristic treats the combined durations as a representative week. The affinity ranks and catalog durations do not establish play frequency or measured playback time.

The frontend displays annual minutes and hours, and divides the unrounded annual estimate by 365 to produce a daily average rounded to the nearest minute. It distinguishes a valid zero from insufficient data and an unavailable estimate. The semicircle uses a fixed 25,000-minute design reference. Its color progresses from green through yellow and orange to red. Values above the reference still display their numerical estimates. The reference is a visual design benchmark.

## Deployment history and project status

The original application used a Netlify-hosted React frontend with a Spring Boot backend deployed through Google App Engine Standard. The repository retains the App Engine configuration, Google Cloud Secret Manager integration, Docker packaging, and Netlify SPA routing used by that deployment architecture.

The original hosted deployment is retired, and the application is available for local demonstration using fictional account data. End-to-end OAuth behavior has not been revalidated against a live Spotify application. Before any future redeployment, the OAuth flow and frontend build toolchain should receive a dedicated security and dependency review.

## Historical evolution

Datafy progressed from a local implementation to separate React and Spring Boot components. Subsequent releases introduced container packaging, API routes and caching, and profile-specific cloud configuration. The backend evolved to a stateless, request-scoped model for listening data. The current fictional provider exercises that same analytical pipeline through the `ListeningSource` boundary.

## Author

[Josh Valentino](https://joshvalentino.com)

## License

No open-source license has been added. The source is available for review. The repository does not grant permission to copy, modify, or redistribute it.
