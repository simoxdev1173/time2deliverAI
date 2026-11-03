# DeliveryIQ

Delivery-time prediction with scikit-learn, FastAPI and Next.js. The frontend calls the trained model through `/api/predict`; there is no fixed demo result.

## Run locally

From the project root, use two PowerShell terminals:

```powershell
.venv/Scripts/python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8001
```

```powershell
npm.cmd run dev
```

Open http://127.0.0.1:3000/prediction. API documentation: http://127.0.0.1:8001/docs. The server-side `BACKEND_URL` setting defaults to http://127.0.0.1:8001.

The map picker lets you choose restaurant A and destination B, drag/zoom, swap endpoints, or enter coordinates. The result keeps the same points and connecting line. Haversine distance feeds the trained model; the line represents straight-line distance, not a routed driving path. Manual distance entry remains available and clears any mapped route. Desktop columns stretch to equal height and stack on mobile.

The location menu contains Casablanca and Rabat only, with Casablanca as the default. Street-map imagery uses the FOSSGIS/OpenStreetMap DE style, which supports Latin-script names and transliteration, with labeled roads at zoom 15. It requires Internet access. The current environment could not load live tiles; the UI reports missing imagery and coordinate entry remains available. Set `NEXT_PUBLIC_MAP_TILE_TEMPLATE` to a compatible Web Mercator tile URL containing `{z}`, `{x}`, and `{y}` if needed. Update provider attribution when switching services. Visible tiles only are loaded and browser caching is preserved. The public tile service supports this small local prototype; review the provider's usage terms before commercial or high-traffic deployment.

An optional departure date displays the estimated arrival date and time. Arrival calculation interprets the selected date/time in `Africa/Casablanca`, independently of the browser timezone, and adds the real model prediction. Calendar rollover and Morocco's Ramadan offset are handled. The date is used for arrival display, not sent as an untrained feature to the ML model. Changing the departure clears the previous estimate. Run `node scripts/check-arrival-design.mjs` for arrival, timezone and UI checks.

`node scripts/check-map-flow.mjs` verifies geometry, equal heights, endpoint selection, the real prediction payload, persistent result markers, manual entry, and mobile/keyboard flow using intercepted test tiles. `node scripts/check-map-tiles.mjs` separately checks real external imagery and fails if it cannot load.

For a fresh installation: create `.venv`, install `requirements.txt`, and run `npm.cmd ci --prefix frontend`.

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
.venv/Scripts/python.exe -m unittest backend.test_pipeline
npm.cmd run typecheck
node scripts/check-live-model.mjs
```

The live browser check requires the two servers and installed Microsoft Edge (override with `BROWSER_CHANNEL`). It compares the displayed result with the actual API response and verifies reset and API failure handling.
"# time2deliverAI" 
