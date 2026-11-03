"""Isolated browser QA server; synthetic test fixture never touches product artifacts."""
from pathlib import Path
import sys
import tempfile
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import uvicorn
from backend.test_pipeline import fixture
from backend.data import prepare_data
from backend.training import split_data,train_models,evaluate_models,export_artifacts
from backend.predictor import Predictor
import backend.main as api

if __name__=='__main__':
    with tempfile.TemporaryDirectory(prefix='deliveryiq-test-only-') as folder:
        path=Path(folder)
        raw=fixture()
        csv=path/'SYNTHETIC_TEST_ONLY.csv'
        raw.to_csv(csv,index=False)
        frame,cleaning=prepare_data(raw)
        train,test=split_data(frame)
        models=train_models(train)
        comparison,predictions=evaluate_models(models,test)
        export_artifacts(frame,train,test,models,comparison,predictions,cleaning,csv,path/'models')
        api.predictor=Predictor(path/'models'/'delivery_model.joblib')
        print('TEST ONLY: synthetic fixture, temporary artifacts, separate API port 8002.',flush=True)
        uvicorn.run(api.app,host='127.0.0.1',port=8002,log_level='warning')
