# Free hosting for a personal demo

Use Vercel Hobby for Next.js and a Render Free Python web service for FastAPI.
No database is needed. The saved model is already tracked in Git.
These instructions were checked against the providers' documentation on 2026-11-05.

## 1. Push the project to GitHub

Include `frontend/`, `backend/`, `backend/models/delivery_model.joblib`,
`requirements-api.txt`, and `.python-version`. Keep `.env` files and `.venv` out of Git.
The API uses the existing trained model; do not train on the hosting service.

## 2. Deploy the backend on Render

Create a **Web Service**, connect your GitHub repository, and use:

| Setting           | Value                                                  |
| ----------------- | ------------------------------------------------------ |
| Runtime           | Python 3                                               |
| Root directory    | Leave empty (repository root)                          |
| Build command     | `pip install -r requirements-api.txt`                  |
| Start command     | `uvicorn backend.main:app --host 0.0.0.0 --port $PORT` |
| Instance type     | Free                                                   |
| Health check path | `/health`                                              |

The repository's `.python-version` selects Python 3.11.
The smaller requirements file excludes notebooks and training tools.
If memory is constrained, set `OMP_NUM_THREADS=1` and `OPENBLAS_NUM_THREADS=1`.

After deployment, open `https://YOUR-SERVICE.onrender.com/health`.
Confirm `status` is `ok` and `model_available` is `true`.
API documentation is available at `/docs`.

## 3. Deploy the frontend on Vercel

Import the same repository as a new Vercel project:

| Setting              | Value                                           |
| -------------------- | ----------------------------------------------- |
| Framework            | Next.js                                         |
| Root directory       | `frontend`                                      |
| Install command      | `npm ci`                                        |
| Build command        | `npm run build`                                 |
| Environment variable | `BACKEND_URL=https://YOUR-SERVICE.onrender.com` |

Use the real Render HTTPS URL without a trailing slash.
Set `BACKEND_URL` before the first build. If you change it later, redeploy:
Next.js uses it when generating the `/api/*` rewrites.
Keep it server-side; do not rename it to `NEXT_PUBLIC_BACKEND_URL`.
The existing proxy connects the browser to the API, so no CORS changes are needed.

## 4. Check the public app

Open the generated `*.vercel.app` address, choose delivery conditions, and calculate
an estimate. Test reset and the map picker too.
The public street-map tiles still require network access.

## Free-plan limitations

- Vercel Hobby is restricted to personal, non-commercial use and has usage limits.
- Render Free sleeps after 15 minutes without inbound traffic. Waking up can take
  about a minute. Open the backend `/health` URL first and wait until it responds;
  then use the frontend. The app currently has a 20-second prediction timeout,
  so the first estimate after sleep can time out; retry once the API is awake.
- Render provides 750 free instance hours per workspace per month, shared by free services.
- Free hosting is suitable for demos. Check current limits and billing settings
  before using the app for ongoing public traffic. The provider subdomains avoid
  the cost of buying a custom domain.

Sources:

- https://render.com/docs/deploy-fastapi
- https://render.com/docs/free
- https://render.com/docs/python-version
- https://vercel.com/docs/monorepos
- https://vercel.com/docs/plans/hobby
