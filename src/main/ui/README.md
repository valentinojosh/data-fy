# Data-fy frontend

The React client uses React Router, Bootstrap and ApexCharts. See the [project README](../../../README.md) for the loopback demo build, launch and screenshot steps.

From this directory, use `npm ci` to install locked dependencies and `npm test -- --watchAll=false` for the frontend tests. Set `REACT_APP_DEMO=true` and `INLINE_RUNTIME_CHUNK=false` before the demonstration production build. Serve that build through the Spring demo profile so the static UI and `/api/demo` share one origin.
