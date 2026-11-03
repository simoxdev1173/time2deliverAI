from pathlib import Path
from fastapi import FastAPI,HTTPException,Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from backend.predictor import Predictor
from backend.schemas import PredictionInput,PredictionOutput

app=FastAPI(title='DeliveryIQ',description='Estimation des délais de livraison par apprentissage automatique.',version='1.0.0')
predictor=Predictor(Path(__file__).resolve().parent/'models'/'delivery_model.joblib')

@app.exception_handler(RequestValidationError)
async def validation_error(request:Request,exc:RequestValidationError):
    return JSONResponse(status_code=422,content={'detail':'Certaines valeurs sont invalides. Vérifiez les champs et les limites du formulaire.','fields':[str(err['loc'][-1]) for err in exc.errors()]})

@app.get('/health')
def health():
    ready=predictor.load()
    return {'status':'ok','model_available':ready,'message':'Modèle prêt.' if ready else 'API disponible. Modèle en attente d’entraînement.'}

@app.get('/model-info')
def model_info():
    if not predictor.load():
        return {'available':False,'message':'Placez le CSV officiel dans data/train.csv puis lancez python -m backend.train.'}
    return predictor.bundle['info']

@app.get('/analytics')
def analytics():
    if not predictor.load():
        raise HTTPException(503,'Les analyses seront disponibles après l’import des données et l’entraînement du modèle.')
    return predictor.bundle['analytics']

@app.post('/predict',response_model=PredictionOutput)
def predict(values:PredictionInput):
    try:
        return predictor.predict(values)
    except ValueError as exc:
        raise HTTPException(422,str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(503,str(exc)) from exc
