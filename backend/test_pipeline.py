"""Tests use explicit synthetic fixtures in temporary directories, never product data."""
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
import numpy as np
import pandas as pd
from fastapi.testclient import TestClient
from backend.data import FEATURES,SOURCE_COLUMNS,haversine,parse_hour,prepare_data,load_csv
from backend.training import split_data,train_models,evaluate_models,export_artifacts
from backend.predictor import Predictor
from backend.schemas import PredictionInput
from backend.main import app

def fixture():
    records=[]
    for i in range(150):
        records.append({'ID':f'TEST-{i}','Delivery_person_ID':f'TEST-COURIER-{i%15}','Delivery_person_Age':25+i%15,'Delivery_person_Ratings':4+(i%10)/10,'Restaurant_latitude':12.97,'Restaurant_longitude':77.59,'Delivery_location_latitude':13.00+(i%6)/100,'Delivery_location_longitude':77.62,'Order_Date':'01-03-2022','Time_Orderd':f'{10+i%12}:30','Time_Order_picked':'13:45','Weatherconditions':'conditions '+['Sunny','Cloudy'][i%2],'Road_traffic_density':['Low','Medium','High'][i%3],'Vehicle_condition':i%3,'Type_of_order':'Meal','Type_of_vehicle':'scooter','multiple_deliveries':i%2,'Festival':'No','City':'Metropolitan','Time_taken(min)':f'(min) {20+i%20}'})
    return pd.DataFrame(records,columns=SOURCE_COLUMNS)

class PipelineTests(unittest.TestCase):
    def test_inference_retains_every_row_and_imputes_bad_coordinates(self):
        raw=fixture().iloc[:3].drop(columns=['Time_taken(min)']).copy()
        raw.loc[0,'Restaurant_latitude']=-12.97
        raw.loc[1,'ID']=raw.loc[0,'ID']
        raw.loc[2,'Delivery_person_ID']=None
        frame,_=prepare_data(raw,inference=True)
        self.assertEqual(len(frame),3)
        self.assertTrue(np.isnan(frame.loc[0,'distance_km']))
        self.assertEqual(frame.ID.tolist(),raw.ID.tolist())

    def test_distance_and_hour(self):
        self.assertAlmostEqual(float(haversine(0,0,0,1)),111.19508,places=4)
        self.assertEqual(parse_hour('12:30'),12.5)
        self.assertEqual(parse_hour('0.5'),12)
        self.assertTrue(np.isnan(parse_hour('25:90')))

    def test_cleaning_and_group_split(self):
        raw=fixture()
        raw.loc[0,'Restaurant_latitude']=-12.97
        raw.loc[1,'Delivery_person_Age']=999
        raw.loc[2,'City']='Metropolitian'
        raw.loc[3,'Weatherconditions']='conditions NaN'
        raw.loc[4,'Time_taken(min)']='(min) -10'
        raw.loc[5,'Time_taken(min)']='invalid 24'
        raw=pd.concat([raw,raw.iloc[[2]]],ignore_index=True)
        frame,report=prepare_data(raw)
        self.assertEqual(report['Doublons supprimés'],1)
        self.assertEqual(report['Coordonnées invalides ou hors zone exclues'],1)
        self.assertEqual(report['Durées invalides exclues'],2)
        self.assertTrue(pd.isna(frame.loc[frame.ID=='TEST-1','age']).all())
        self.assertEqual(frame.loc[frame.ID=='TEST-2','city'].iloc[0],'Metropolitan')
        self.assertTrue(pd.isna(frame.loc[frame.ID=='TEST-3','weather']).all())
        train,test=split_data(frame)
        self.assertTrue(set(train.Delivery_person_ID).isdisjoint(set(test.Delivery_person_ID)))

    def test_missing_csv_and_schema(self):
        with tempfile.TemporaryDirectory() as folder:
            with self.assertRaises(FileNotFoundError): load_csv(Path(folder)/'missing.csv')
            path=Path(folder)/'test.csv'
            pd.DataFrame({'invented':[1]}).to_csv(path,index=False)
            with self.assertRaises(ValueError): load_csv(path)

    def test_api_unavailable_and_validation(self):
        with tempfile.TemporaryDirectory() as folder:
            predictor=Predictor(Path(folder)/'missing.joblib')
            with patch('backend.main.predictor',predictor):
                client=TestClient(app)
                self.assertFalse(client.get('/health').json()['model_available'])
                self.assertFalse(client.get('/model-info').json()['available'])
                self.assertEqual(client.get('/analytics').status_code,503)
                self.assertEqual(client.post('/predict',json=self.input()).status_code,503)
                invalid={**self.input(),'distance_km':-1,'age':12}
                response=client.post('/predict',json=invalid)
                self.assertEqual(response.status_code,422)
                self.assertIn('invalides',response.json()['detail'])

    @staticmethod
    def input():
        return {'distance_km':5,'weather':'Sunny','traffic':'Low','vehicle':'scooter','order_hour':12,'age':30,'ratings':4.5,'vehicle_condition':1,'multiple_deliveries':0,'festival':'No','city':'Metropolitan','order_type':'Meal'}

    def test_real_pipeline_roundtrip_and_api(self):
        raw=fixture()
        raw['Delivery_person_Age']=raw.Delivery_person_Age.astype(str)
        raw.loc[0,'Delivery_person_Age']='NaN'
        raw.loc[1,'Weatherconditions']='conditions NaN'
        raw.loc[2,'Time_Orderd']='NaN'
        frame,cleaning=prepare_data(raw)
        train,test=split_data(frame)
        models=train_models(train)
        comparison,predictions=evaluate_models(models,test)
        # Imputation statistics must come exclusively from the training partition.
        medians=models['Forêt aléatoire'].named_steps['preprocessing'].named_transformers_['numeric'].named_steps['impute'].statistics_
        np.testing.assert_allclose(medians,train[['distance_km','order_hour','age','ratings','vehicle_condition','multiple_deliveries']].median())
        with tempfile.TemporaryDirectory() as folder:
            csv=Path(folder)/'SYNTHETIC_TEST_ONLY.csv'
            raw.to_csv(csv,index=False)
            info,report=export_artifacts(frame,train,test,models,comparison,predictions,cleaning,csv,Path(folder)/'artifacts')
            predictor=Predictor(Path(folder)/'artifacts'/'delivery_model.joblib')
            value=PredictionInput(**self.input())
            expected=float(models['Forêt aléatoire'].predict(pd.DataFrame([self.input()],columns=FEATURES))[0])
            self.assertEqual(predictor.predict(value)['prediction_minutes'],round(expected,1))
            self.assertEqual(report['model_id'],info['model_id'])
            self.assertEqual(sum(x['count'] for x in report['distribution']),len(frame))
            with patch('backend.main.predictor',predictor):
                client=TestClient(app)
                response=client.post('/predict',json=self.input())
                self.assertEqual(response.status_code,200)
                self.assertEqual(response.json()['prediction_minutes'],round(expected,1))
                self.assertTrue(client.get('/model-info').json()['available'])
                self.assertEqual(client.get('/analytics').json()['test_rows'],len(test))
                unknown={**self.input(),'weather':'Fog'}
                self.assertEqual(client.post('/predict',json=unknown).status_code,422)

if __name__=='__main__':
    unittest.main()
