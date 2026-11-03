"""Reproducible evaluation; never run from API requests."""
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestRegressor, HistGradientBoostingRegressor
from sklearn.dummy import DummyRegressor
from sklearn.inspection import permutation_importance
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import GroupShuffleSplit
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
import sklearn
from backend.data import NUMERIC, CATEGORICAL, FEATURES

SEED = 42
ROOT = Path(__file__).resolve().parents[1]

def split_data(frame):
    splitter = GroupShuffleSplit(n_splits=1, test_size=.2, random_state=SEED)
    train, test = next(splitter.split(frame, groups=frame.Delivery_person_ID))
    return frame.iloc[train], frame.iloc[test]

def make_pipeline(estimator):
    numeric = Pipeline([('impute',SimpleImputer(strategy='median',keep_empty_features=True)),('scale',StandardScaler())])
    categorical = Pipeline([('impute',SimpleImputer(strategy='most_frequent',keep_empty_features=True)),('encode',OneHotEncoder(handle_unknown='ignore',sparse_output=False))])
    preprocessing = ColumnTransformer([('numeric',numeric,NUMERIC),('categorical',categorical,CATEGORICAL)])
    return Pipeline([('preprocessing',preprocessing),('model',estimator)])

def train_models(train):
    models = {
        "Median baseline":make_pipeline(DummyRegressor(strategy="median")),
        "Histogram gradient boosting":make_pipeline(HistGradientBoostingRegressor(max_iter=450, learning_rate=.07, max_leaf_nodes=31, l2_regularization=5, early_stopping=True, random_state=SEED)),
        'Régression linéaire':make_pipeline(LinearRegression()),
        'Forêt aléatoire':make_pipeline(RandomForestRegressor(n_estimators=200,max_depth=22,min_samples_leaf=3,random_state=SEED,n_jobs=-1)),
    }
    for model in models.values():
        model.fit(train[FEATURES], train.target)
    return models

def evaluate_models(models, test):
    comparison, predictions = [], {}
    for name, pipeline in models.items():
        predicted = pipeline.predict(test[FEATURES])
        predictions[name] = predicted
        comparison.append({'name':name,'mae':float(mean_absolute_error(test.target,predicted)),'rmse':float(np.sqrt(mean_squared_error(test.target,predicted))),'r2':float(r2_score(test.target,predicted))})
    return comparison, predictions

def feature_importance(pipeline, test=None):
    if not hasattr(pipeline.named_steps['model'], 'feature_importances_'):
        sample = test.sample(min(1500, len(test)), random_state=SEED)
        values = permutation_importance(pipeline, sample[FEATURES], sample.target, scoring='neg_mean_absolute_error', n_repeats=3, random_state=SEED).importances_mean
        values = np.maximum(values, 0)
        values = values / values.sum() if values.sum() else values
        return sorted([{'name':name,'importance':float(value)} for name,value in zip(FEATURES,values)], key=lambda x:x['importance'], reverse=True)
    importance = pipeline.named_steps['model'].feature_importances_
    result = []
    for i, col in enumerate(NUMERIC):
        result.append({'name':col,'importance':float(importance[i])})
    encoder = pipeline.named_steps['preprocessing'].named_transformers_['categorical'].named_steps['encode']
    offset = len(NUMERIC)
    for name, cats in zip(CATEGORICAL,encoder.categories_):
        result.append({'name':name,'importance':float(importance[offset:offset+len(cats)].sum())})
        offset += len(cats)
    return sorted(result,key=lambda x:x['importance'],reverse=True)

def export_artifacts(frame, train, test, models, comparison, predictions, cleaning, source_path, output_dir=None, selected_name=None, validation_comparison=None):
    output = Path(output_dir) if output_dir else ROOT/'backend'/'models'
    output.mkdir(parents=True,exist_ok=True)
    source_hash = hashlib.sha256(Path(source_path).read_bytes()).hexdigest()
    selected_name = selected_name or 'Forêt aléatoire'
    model = models[selected_name]
    trained_at = datetime.now(timezone.utc).isoformat()
    model_id = hashlib.sha256((source_hash+json.dumps(model.get_params(deep=False),default=str)+sklearn.__version__).encode()).hexdigest()[:12]
    encoded_categories = model.named_steps['preprocessing'].named_transformers_['categorical'].named_steps['encode'].categories_
    categories = {name:[str(v) for v in values] for name,values in zip(CATEGORICAL,encoded_categories)}
    ranges = {col:{'min':float(train[col].min()),'max':float(train[col].max())} for col in NUMERIC if train[col].notna().any()}
    info = {'available':True,'model_id':model_id,'trained_at':trained_at,'rows':len(frame),'test_rows':len(test),'metrics':{k:v for k,v in next(row for row in comparison if row['name'] == selected_name).items() if k!='name'},'categories':categories,'ranges':ranges,'features':FEATURES,'sklearn_version':sklearn.__version__,'source_sha256':source_hash,'source':'https://www.kaggle.com/datasets/gauravmalik26/food-delivery-dataset','random_seed':SEED}
    info.update({'model_name':selected_name, 'fit_rows':len(frame), 'validation_comparison':validation_comparison, 'evaluation_note':'Metrics are from untouched courier-group holdout; deployed pipeline refitted on all cleaned labeled rows.'})
    bins = np.arange(0, int(np.ceil(frame.target.max()/5))*5+6,5)
    counts,edges = np.histogram(frame.target,bins=bins)
    distribution = [{'name':f'{int(edges[i])}–{int(edges[i+1])}','count':int(c)} for i,c in enumerate(counts)]
    def means(col):
        return [{'name':str(k),'minutes':float(v)} for k,v in frame.groupby(col,dropna=True).target.mean().sort_values().items()]
    # Scatter contains only genuine held-out predictions; fixed seed sample.
    scatter_frame = pd.DataFrame({'actual':test.target.to_numpy(),'predicted':predictions[selected_name],'distance':test.distance_km.to_numpy(),'time':test.target.to_numpy()})
    scatter = scatter_frame.sample(min(450,len(test)),random_state=SEED).to_dict('records')
    analytics = {**info,'distribution':distribution,'traffic':means('traffic'),'weather':means('weather'),'feature_importance':feature_importance(model, test),'scatter':scatter,'comparison':comparison,'cleaning':cleaning,'split_method':'Séparation par identifiant de livreur : environ 80 % pour l’entraînement et 20 % pour le test, graine 42. Aucun livreur ne figure dans les deux ensembles. Les identifiants, la date et l’heure de collecte ne sont pas des variables prédictives.'}
    model.fit(frame[FEATURES], frame.target)
    final_categories = model.named_steps['preprocessing'].named_transformers_['categorical'].named_steps['encode'].categories_
    info['categories'] = {name:[str(v) for v in values] for name,values in zip(CATEGORICAL,final_categories)}
    info['ranges'] = {col:{'min':float(frame[col].min()),'max':float(frame[col].max())} for col in NUMERIC if frame[col].notna().any()}
    analytics.update(info)
    # Save the pipeline and matching metadata as one bundle, with atomic replacement.
    temp = output/'model.pending.joblib'
    joblib.dump({'pipeline':model,'info':info,'analytics':analytics},temp,compress=3)
    temp.replace(output/'delivery_model.joblib')
    (output/'model-info.json').write_text(json.dumps(info,ensure_ascii=False,indent=2,allow_nan=False),encoding='utf-8')
    (output/'analytics.json').write_text(json.dumps(analytics,ensure_ascii=False,indent=2,allow_nan=False),encoding='utf-8')
    (output/'evaluation.csv').write_text(scatter_frame.to_csv(index=False),encoding='utf-8')
    return info,analytics
