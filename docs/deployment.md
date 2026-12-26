# Deployment configuration

## Frontend API URL

Set `VITE_API_BASE_URL` in the frontend build environment to the backend API base URL,
including the `/api` path. For example, use the pattern
`https://<your-backend-host>/api` and replace the placeholder with your actual backend
host. Do not put credentials or secrets in this frontend variable.

The root `.env.example` documents this variable. Copy it to the frontend's root `.env`
for local build configuration, or set the variable in the deployment platform before
running `npm run build`. Vite embeds `VITE_` variables into the generated client bundle.

In production, the frontend rejects a missing API URL and rejects non-HTTPS URLs for
remote hosts; it does not fall back to localhost. Local development retains the
existing `http://localhost:5000/api` fallback.
