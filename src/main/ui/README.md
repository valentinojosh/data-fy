# Data-fy frontend

The React client uses React Router, Bootstrap, Axios, and ApexCharts. For prerequisites, API origins, the frontend container, and the credential-free demonstration, see the [project README](../../../README.md).

For ordinary development in this directory, use the API URL from `.env.example`, keep `REACT_APP_DEMO` unset or `false`, and run `npm ci` followed by `npm start`. The [frontend development instructions](../../../README.md#frontend-development) show how to keep the browser on the expected loopback origin.

Use `npm test -- --watchAll=false` for the test suite and `npm run build` for an ordinary production bundle. The [demo preparation workflow](../../../README.md#local-demonstration) builds a separate frontend with `REACT_APP_DEMO=true` and `INLINE_RUNTIME_CHUNK=false` and serves it through the Spring demo profile.
