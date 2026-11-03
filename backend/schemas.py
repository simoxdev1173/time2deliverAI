from typing import Literal
from pydantic import BaseModel,ConfigDict,Field

class PredictionInput(BaseModel):
    model_config=ConfigDict(extra='forbid',allow_inf_nan=False)
    distance_km:float=Field(ge=.05,le=50,description='Distance de Haversine en kilomètres, pas distance routière.')
    weather:Literal['Sunny','Stormy','Sandstorms','Cloudy','Fog','Windy']
    traffic:Literal['Low','Medium','High','Jam']
    vehicle:Literal['motorcycle','scooter','electric_scooter','bicycle']
    order_hour:float=Field(ge=0,lt=24)
    age:int=Field(ge=18,le=65)
    ratings:float=Field(ge=1,le=5)
    vehicle_condition:int=Field(ge=0,le=3)
    multiple_deliveries:int=Field(ge=0,le=3)
    festival:Literal['Yes','No']
    city:Literal['Metropolitan','Urban','Semi-Urban']
    order_type:Literal['Snack','Meal','Drinks','Buffet']

class PredictionOutput(BaseModel):
    prediction_minutes:float
    model_id:str
    warning:str|None=None
