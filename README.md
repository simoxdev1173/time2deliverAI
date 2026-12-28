# Time2Deliver AI

Delivery-time prediction with scikit-learn, FastAPI and TanStack Start (React/Vite).
The redesigned frontend calls the trained model through server functions; predictions are never replaced with demo values.

## Deploy the redesigned frontend to Vercel

The old project used Next.js. The redesign uses TanStack Start, so a Next.js framework preset causes `NEXT_NO_VERSION`.

In Vercel Project Settings, set **Root Directory** to `frontend`. The checked-in `frontend/vercel.json` selects **TanStack Start**, installs with `npm ci`, and builds with `npm run build`. Clear any old Next.js output-directory override (such as `.next`). Nitro generates the Vercel functions and static assets in `.vercel/output`.

Set the server-side environment variable `DELIVERYIQ_API_URL` to your FastAPI service for both Preview and Production. The current default is `https://time2deliverai.onrender.com`. Do not prefix this variable with `VITE_`. Redeploy after pushing these changes or updating settings. No Next.js dependency is needed.

The Python API remains a separate service. Its health endpoint must report `model_available: true`; the frontend uses `/predict` and `/analytics`. A sleeping service can take up to a minute to wake. API errors produce an error/retry screen, never a fabricated prediction.

## Run locally

```powershell
npm.cmd ci --prefix frontend
npm.cmd run dev
```

Open the URL Vite prints. Routes are `/` (planning), `/resultat` (estimation), and `/analyses` (model analytics).

By default, local development uses the deployed API. To use a local model instead, install the Python dependencies in a virtual environment, then run in separate PowerShell terminals:

```powershell
.venv/Scripts/python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8001
```

```powershell
$env:DELIVERYIQ_API_URL = "http://127.0.0.1:8001"
npm.cmd run dev
```

Select restaurant A and customer B on the map, or enter a distance manually. The model uses straight-line Haversine distance, weather, traffic, vehicle, departure hour and courier details. OpenStreetMap tiles require Internet access. The form is kept in session storage for the current tab.

Departure time is interpreted as Morocco wall-clock time; the result adds the predicted duration and indicates a next-day arrival. The redesigned form accepts a time, not a departure date. The displayed range uses the model's average holdout error, not a calibrated confidence interval. Predictions are trained on Indian delivery data; accuracy in Morocco has not been validated.

## Train and generate submission

```powershell
.venv/Scripts/python.exe -m backend.train
```

Defaults use your `data_delivery-time-predection/train.csv`, `test.csv`, and `Sample_Submission.csv`. Override with `--csv`, `--test-csv`, `--sample`, and `--submission`.

Training compares a median baseline, linear regression, random forest and histogram gradient boosting. Courier identities are separated into training, validation and final holdout groups. Validation MAE selects the model; the final holdout is never used for selection or preprocessing. The selected pipeline is then refitted on all cleaned labeled rows for deployment and submission.

Holdout results (8,151 rows):

| Model | MAE (minutes) | RMSE (minutes) | R2 |
| --- | ---: | ---: | ---: |
| Median baseline | 7.567 | 9.400 | -0.001 |
| Linear regression | 4.823 | 6.080 | 0.581 |
| Random forest | 3.170 | 3.993 | 0.819 |
| Histogram gradient boosting (selected) | 3.142 | 3.944 | 0.824 |

Of 45,593 training rows, 41,522 remain after excluding invalid or out-of-region coordinates. Numeric missing values use training medians; categorical values use training modes and one-hot encoding. Features include Haversine distance, order hour, courier age/rating, vehicle condition, multiple deliveries, weather, traffic, vehicle, festival, city and order type. IDs, pickup time, and the target are excluded from predictors. Distances are straight-line distances, not road distances.

All 11,399 supplied test rows receive predictions, including rows with missing or invalid coordinates (distance is imputed). `data/submission.csv` preserves the sample submission columns, IDs and order. Sample target values are ignored. Test labels are unavailable, so the reported scores describe the labeled holdout only. Results are estimates for the source Indian delivery data; other regions require validation.

Artifacts in `backend/models/`: fitted `delivery_model.joblib`, `model-info.json`, `analytics.json`, and `evaluation.csv`. Metadata includes source hash, random seed, scikit-learn version, validation comparisons and holdout metrics. The API loads the saved pipeline and never trains on requests. Only load trusted joblib files.

## Verification

```powershell
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
npm.cmd run test:deployment
```

`test:deployment` requires a completed build and network access (or a running local API via `DELIVERYIQ_API_URL`). It calls the generated Vercel handler and checks planning, empty/invalid results, live model estimates, arrival display and analytics. Unit tests cover form-to-API payload mapping, timeout/error handling, invalid model responses and explanation failures. These checks do not replace a visual browser review.

Backend training tests remain available with `.venv/Scripts/python.exe -m unittest backend.test_pipeline`. Older browser scripts in `scripts/` target the previous Next.js UI and are not the redesign verification suite.
