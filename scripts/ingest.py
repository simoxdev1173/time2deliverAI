"""Download the official public archive, or validate a manually downloaded CSV."""
import argparse
import hashlib
import io
import json
from pathlib import Path
import sys
from urllib.request import urlopen,Request
from urllib.error import URLError
import zipfile
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from backend.data import load_csv
ROOT=Path(__file__).resolve().parents[1]
URL='https://www.kaggle.com/api/v1/datasets/download/gauravmalik26/food-delivery-dataset'

def main():
    parser=argparse.ArgumentParser(description='Importer les données officielles DeliveryIQ.')
    parser.add_argument('--csv',type=Path,help='Chemin vers le train.csv téléchargé manuellement.')
    args=parser.parse_args()
    target=ROOT/'data'/'train.csv'
    try:
        if args.csv:
            source=args.csv.resolve()
            frame=load_csv(source)
            payload=source.read_bytes()
            origin='Import manuel du CSV officiel Kaggle'
        else:
            with urlopen(Request(URL,headers={'User-Agent':'DeliveryIQ/1.0'}),timeout=60) as response:
                payload=response.read()
            with zipfile.ZipFile(io.BytesIO(payload)) as archive:
                matches=[n for n in archive.namelist() if Path(n).name.lower()=='train.csv']
                if len(matches)!=1:
                    raise ValueError('Le fichier train.csv est absent ou ambigu dans l’archive Kaggle.')
                payload=archive.read(matches[0])
            # Validate before replacing a usable local dataset.
            import pandas as pd
            from backend.data import SOURCE_COLUMNS
            frame=pd.read_csv(io.BytesIO(payload),skipinitialspace=True)
            if not set(SOURCE_COLUMNS).issubset(frame.columns.str.strip()):
                raise ValueError('Le schéma du fichier téléchargé ne correspond pas au dataset officiel.')
            origin=URL
        target.parent.mkdir(exist_ok=True)
        if args.csv is None or args.csv.resolve()!=target.resolve():
            target.write_bytes(payload)
        provenance={'source':'https://www.kaggle.com/datasets/gauravmalik26/food-delivery-dataset','ingestion':origin,'sha256':hashlib.sha256(payload).hexdigest(),'rows':len(frame),'columns':list(frame.columns)}
        (target.parent/'provenance.json').write_text(json.dumps(provenance,ensure_ascii=False,indent=2),encoding='utf-8')
        print(f'CSV inspecté : {len(frame)} lignes, {len(frame.columns)} colonnes. Enregistré dans {target}.')
    except (URLError,TimeoutError,zipfile.BadZipFile,ValueError,FileNotFoundError) as exc:
        parser.exit(1,f'Import impossible : {exc}\nTéléchargez train.csv sur https://www.kaggle.com/datasets/gauravmalik26/food-delivery-dataset puis lancez python scripts/ingest.py --csv CHEMIN/train.csv\nAucune donnée de remplacement ne sera créée.\n')

if __name__=='__main__':
    main()
