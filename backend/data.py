"""Shared schema and deterministic feature engineering for the official Kaggle CSV."""
from pathlib import Path
import numpy as np
import pandas as pd

NUMERIC = ['distance_km', 'order_hour', 'age', 'ratings', 'vehicle_condition', 'multiple_deliveries']
CATEGORICAL = ['weather', 'traffic', 'vehicle', 'festival', 'city', 'order_type']
FEATURES = NUMERIC + CATEGORICAL
SOURCE_COLUMNS = ['ID', 'Delivery_person_ID', 'Delivery_person_Age', 'Delivery_person_Ratings', 'Restaurant_latitude', 'Restaurant_longitude', 'Delivery_location_latitude', 'Delivery_location_longitude', 'Order_Date', 'Time_Orderd', 'Time_Order_picked', 'Weatherconditions', 'Road_traffic_density', 'Vehicle_condition', 'Type_of_order', 'Type_of_vehicle', 'multiple_deliveries', 'Festival', 'City', 'Time_taken(min)']
RENAME = {'Delivery_person_Age': 'age', 'Delivery_person_Ratings':'ratings', 'Weatherconditions':'weather', 'Road_traffic_density':'traffic', 'Type_of_vehicle':'vehicle', 'Vehicle_condition':'vehicle_condition', 'multiple_deliveries':'multiple_deliveries', 'Festival':'festival', 'City':'city', 'Type_of_order':'order_type'}

def haversine(lat1, lon1, lat2, lon2):
    """Great-circle distance in km, Earth radius 6371.0088 km; not road distance."""
    a1, o1, a2, o2 = [np.radians(x) for x in (lat1, lon1, lat2, lon2)]
    value = np.sin((a2-a1)/2)**2 + np.cos(a1)*np.cos(a2)*np.sin((o2-o1)/2)**2
    return 6371.0088 * 2 * np.arcsin(np.sqrt(np.clip(value, 0, 1)))

def parse_hour(value):
    if pd.isna(value):
        return np.nan
    text = str(value).strip()
    if ':' in text:
        try:
            parts = [float(x) for x in text.split(':')]
            h, m = parts[:2]
            if 0 <= h < 24 and 0 <= m < 60:
                return h + m/60
        except (ValueError, TypeError):
            return np.nan
    try:
        fraction = float(text)
        # Excel serial time fractions, observed in some exports.
        return fraction*24 if 0 <= fraction < 1 else np.nan
    except ValueError:
        return np.nan

def load_csv(path: str | Path, require_target=True):
    path = Path(path)
    if not path.is_file():
        raise FileNotFoundError(f'CSV introuvable : {path}. Placez le train.csv officiel dans data/train.csv, puis relancez python -m backend.train.')
    frame = pd.read_csv(path, skipinitialspace=True)
    frame.columns = frame.columns.str.strip()
    required = SOURCE_COLUMNS if require_target else SOURCE_COLUMNS[:-1]
    missing = sorted(set(required) - set(frame.columns))
    if missing:
        raise ValueError(f'Schéma CSV incompatible. Colonnes manquantes : {", ".join(missing)}. Utilisez le train.csv complet de Gaurav Malik, pas test.csv.')
    return frame

def prepare_data(raw: pd.DataFrame, inference=False):
    frame = raw.copy()
    for col in frame.select_dtypes(include=['object', 'string']).columns:
        frame[col] = frame[col].astype('string').str.strip().replace({'NaN':pd.NA, 'nan':pd.NA, '':pd.NA, 'None':pd.NA})
    report = {'Lignes initiales':len(frame)}
    before = len(frame)
    frame = frame if inference else frame.drop_duplicates()
    valid_id = frame['ID'].notna()
    frame = frame.copy() if inference else frame.loc[~(valid_id & frame['ID'].duplicated())].copy()
    report['Doublons supprimés'] = before-len(frame)
    frame['target'] = np.nan if inference else pd.to_numeric(frame['Time_taken(min)'].astype('string').str.replace(r'^\(min\)\s*', '', regex=True), errors='coerce')
    good_target = frame.target.between(1, 180).fillna(False)
    report['Durées invalides exclues'] = int((~good_target).sum())
    frame = frame.copy() if inference else frame.loc[good_target].copy()
    coords = ['Restaurant_latitude','Restaurant_longitude','Delivery_location_latitude','Delivery_location_longitude']
    for col in coords:
        frame[col] = pd.to_numeric(frame[col], errors='coerce')
    # Source concerns Indian cities: nonpositive/invalid coordinates are suspect.
    # Do not silently take absolute values and relocate restaurants.
    valid = (frame[coords[0]].between(6,38) & frame[coords[2]].between(6,38) & frame[coords[1]].between(68,98) & frame[coords[3]].between(68,98)).fillna(False)
    report['Coordonnées invalides ou hors zone exclues'] = int((~valid).sum())
    if inference:
        frame.loc[~valid, coords] = np.nan
    else:
        frame = frame.loc[valid].copy()
    frame['distance_km'] = haversine(*(frame[c] for c in coords))
    valid_distance = frame.distance_km.between(.05,50).fillna(False)
    report['Distances hors intervalle exclues'] = int((~valid_distance).sum())
    if inference:
        frame.loc[~valid_distance, 'distance_km'] = np.nan
    else:
        frame = frame.loc[valid_distance].copy()
    frame['order_hour'] = frame.Time_Orderd.map(parse_hour)
    frame = frame.rename(columns=RENAME)
    for name, bounds in {'age':(18,65), 'ratings':(1,5), 'vehicle_condition':(0,3), 'multiple_deliveries':(0,3)}.items():
        values = pd.to_numeric(frame[name], errors='coerce')
        frame[name] = values.where(values.between(*bounds), np.nan)
    frame['weather'] = frame.weather.str.replace(r'^conditions\s*', '', regex=True).replace({'NaN':pd.NA,'nan':pd.NA,'':pd.NA})
    # Normalize the spelling present in the original Kaggle city labels.
    frame['city'] = frame.city.replace({'Metropolitian':'Metropolitan'})
    for name in CATEGORICAL:
        frame[name] = frame[name].astype(object).where(frame[name].notna(), np.nan)
    # Group split requires a courier identity; exclude unknown identities explicitly.
    valid = frame.Delivery_person_ID.notna()
    report['Identités livreur manquantes exclues'] = int((~valid).sum())
    frame = (frame if inference else frame.loc[valid]).reset_index(drop=True)
    report['Lignes retenues'] = len(frame)
    if not inference and (len(frame) < 100 or frame.Delivery_person_ID.nunique() < 5):
        raise ValueError('Données insuffisantes après nettoyage : au moins 100 livraisons et 5 livreurs distincts sont nécessaires.')
    return frame, report
