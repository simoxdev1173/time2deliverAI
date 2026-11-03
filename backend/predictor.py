"""Load trusted, locally trained artifacts only. Joblib must never load user uploads."""
import logging
from pathlib import Path
import joblib
import numpy as np
import pandas as pd
from backend.data import FEATURES
from backend.schemas import PredictionInput

class Predictor:
    def __init__(self,path:Path):
        self.path=path
        self.bundle=None
        self.signature=None

    def load(self):
        if not self.path.is_file():
            self.bundle=None
            self.signature=None
            return False
        stat=self.path.stat()
        signature=(stat.st_mtime_ns,stat.st_size)
        if signature!=self.signature:
            try:
                bundle=joblib.load(self.path)
                if bundle['info']['features']!=FEATURES:
                    raise ValueError('Le schéma du modèle est incompatible.')
                if bundle['info']['model_id']!=bundle['analytics']['model_id']:
                    raise ValueError('Le rapport ne correspond pas au modèle.')
                self.bundle=bundle
                self.signature=signature
            except Exception:
                logging.exception('Impossible de charger le modèle DeliveryIQ.')
                self.bundle=None
                return False
        return self.bundle is not None

    def predict(self,values:PredictionInput):
        if not self.load():
            raise RuntimeError('Modèle indisponible. L’entraînement sur les données réelles doit être terminé avant de calculer une estimation.')
        data=values.model_dump()
        info=self.bundle['info']
        warnings=[]
        for key,categories in info['categories'].items():
            if data[key] not in categories:
                raise ValueError('Une condition sélectionnée est absente des catégories apprises. Actualisez le formulaire.')
        for key,bounds in info['ranges'].items():
            if not bounds['min']<=data[key]<=bounds['max']:
                warnings.append(key)
        frame=pd.DataFrame([data],columns=FEATURES)
        predicted=float(self.bundle['pipeline'].predict(frame)[0])
        if not np.isfinite(predicted) or predicted<=0:
            raise RuntimeError('Le modèle a renvoyé un résultat invalide. Aucune estimation ne peut être affichée.')
        return {'prediction_minutes':round(predicted,1),'model_id':info['model_id'],'warning':'Certaines conditions sont hors de l’intervalle observé à l’entraînement ; cette estimation est moins étayée.' if warnings else None}
