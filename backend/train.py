import argparse
import json
from backend.data import load_csv,prepare_data
from backend.training import ROOT,split_data,train_models,evaluate_models,export_artifacts
from backend.data import FEATURES
import numpy as np
import pandas as pd

def main():
    parser=argparse.ArgumentParser(description='Entraîner DeliveryIQ sur le CSV officiel Kaggle.')
    parser.add_argument('--csv',default=str(ROOT/'data_delivery-time-predection'/'train.csv'))
    parser.add_argument('--test-csv',default=str(ROOT/'data_delivery-time-predection'/'test.csv'))
    parser.add_argument('--sample',default=str(ROOT/'data_delivery-time-predection'/'Sample_Submission.csv'))
    parser.add_argument('--submission',default=str(ROOT/'data'/'submission.csv'))
    args=parser.parse_args()
    try:
        raw=load_csv(args.csv)
        print('Schéma inspecté :', list(raw.columns))
        frame,cleaning=prepare_data(raw)
        print(json.dumps(cleaning,ensure_ascii=False,indent=2))
        train,test=split_data(frame)
        fit,validation=split_data(train)
        models=train_models(fit)
        validation_comparison,_=evaluate_models(models,validation)
        selected=min(validation_comparison,key=lambda row:row['mae'])['name']
        print('Validation:',json.dumps(validation_comparison),flush=True)
        for model in models.values():
            model.fit(train[FEATURES],train.target)
        comparison,predictions=evaluate_models(models,test)
        info,_=export_artifacts(frame,train,test,models,comparison,predictions,cleaning,args.csv,selected_name=selected,validation_comparison=validation_comparison)
        raw_test=load_csv(args.test_csv,require_target=False)
        test_features,_=prepare_data(raw_test,inference=True)
        sample=pd.read_csv(args.sample)
        if len(sample)!=len(raw_test) or not sample['ID'].astype(str).str.strip().equals(raw_test['ID'].astype(str).str.strip()):
            raise ValueError('Sample submission IDs/order do not match test.csv.')
        predicted=models[selected].predict(test_features[FEATURES])
        if not np.isfinite(predicted).all() or (predicted<=0).any():
            raise ValueError('Invalid test predictions.')
        sample.iloc[:,1]=predicted
        output=ROOT/args.submission
        output.parent.mkdir(parents=True,exist_ok=True)
        sample.to_csv(output,index=False)
        print(f'Submission: {output} ({len(sample)} rows)',flush=True)
        print(json.dumps({'évaluation':comparison,'modèle':info['model_id']},ensure_ascii=False,indent=2))
    except (FileNotFoundError,ValueError) as exc:
        parser.exit(1,f'{exc}\n')

if __name__=='__main__':
    main()
