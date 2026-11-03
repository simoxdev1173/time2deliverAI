"""Generate the reproducible, unexecuted notebook. No training results are fabricated."""
import json
from pathlib import Path

cells=[]
def md(text):
    cells.append({'cell_type':'markdown','metadata':{},'source':text.splitlines(keepends=True)})
def code(text):
    cells.append({'cell_type':'code','execution_count':None,'metadata':{},'outputs':[],'source':text.splitlines(keepends=True)})

md('''# DeliveryIQ · Prédire, comprendre, évaluer

Ce notebook reproduit la chaîne d’entraînement utilisée par l’API. Il utilise le **train.csv officiel complet** du [Food Delivery Dataset de Gaurav Malik](https://www.kaggle.com/datasets/gauravmalik26/food-delivery-dataset).

**État à la livraison :** le réseau de l’environnement bloque le téléchargement de Kaggle. Le notebook est volontairement non exécuté et aucun score n’est annoncé. Télécharger le CSV dans `data/train.csv`, puis exécuter toutes les cellules. Les résultats seront alors calculés et le modèle sera sauvegardé.

Les versions exactes utilisées sont conservées dans `requirements-lock.txt`. Graine aléatoire : 42. Ne jamais charger un fichier Joblib non fiable.''')
code('''from pathlib import Path
import sys
ROOT = Path.cwd() if (Path.cwd() / 'backend').is_dir() else Path.cwd().parent
sys.path.insert(0, str(ROOT))
import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
from IPython.display import display
from backend.data import load_csv, prepare_data, FEATURES, NUMERIC, CATEGORICAL, haversine
from backend.training import split_data, train_models, evaluate_models, feature_importance, export_artifacts, SEED
CSV = ROOT / 'data' / 'train.csv'
plt.rcParams.update({'figure.figsize': (10, 4), 'axes.spines.top': False, 'axes.spines.right': False})''')
md('''## 1. Charger et inspecter le CSV réel

Le chargeur vérifie les 20 colonnes attendues. L’inspection ci-dessous précède toute transformation. Les noms proviennent du schéma du dataset, notamment `Time_Orderd` et `Time_taken(min)` : leur orthographe est conservée à l’ingestion.''')
code('''raw = load_csv(CSV)
display(raw.head())
print('Dimensions :', raw.shape)
print('Colonnes :', raw.columns.tolist())
raw.info()
display(raw.describe(include='all').T)
display(raw.isna().sum().rename('Valeurs manquantes'))
print('Doublons exacts :', raw.duplicated().sum())''')
md('''## 2. Identifier la cible et nettoyer

La cible est `Time_taken(min)`, parfois stockée sous la forme `(min) 24`. On extrait sa valeur numérique et on exclut les durées manquantes ou hors de 1 à 180 minutes. Les doublons exacts et identifiants de commande répétés sont supprimés ; le premier enregistrement est conservé.

Les coordonnées nulles, négatives ou hors d’une enveloppe géographique indienne (latitude 6–38°, longitude 68–98°) sont exclues. On ne corrige pas arbitrairement le signe des coordonnées. Les distances hors de 0,05–50 km sont exclues, ce qui définit le domaine d’usage du modèle et peut introduire un biais de sélection.

Les âges hors de 18–65 ans, notes hors de 1–5, états et nombres de livraisons hors de 0–3 deviennent manquants. **Leur imputation sera ajustée uniquement sur l’entraînement**. Les chaînes `NaN`, les espaces et le préfixe `conditions` de la météo sont normalisés. Les identités de livreur manquantes sont exclues pour permettre une séparation sans recouvrement de livreurs.''')
code('''frame, cleaning = prepare_data(raw)
display(pd.Series(cleaning, name='Nombre de lignes'))
display(frame[FEATURES + ['target']].head())
display(frame[FEATURES].isna().sum().rename('Valeurs à imputer sur entraînement'))
for name in CATEGORICAL:
    print(name, sorted(frame[name].dropna().unique()))''')
md('''## 3. Construire la distance et l’heure

La distance est calculée dans `prepare_data` avec la formule de Haversine :

`d = 2 R arcsin(sqrt(sin²(Δφ/2) + cos(φ1) cos(φ2) sin²(Δλ/2)))`, avec `R = 6371,0088 km`.

Il s’agit de la distance **à vol d’oiseau**, pas d’un itinéraire routier. Le formulaire de l’application demande cette même grandeur. `Time_Orderd` est converti en heure décimale ; les fractions horaires de type Excel sont aussi prises en charge. L’heure de collecte, potentiellement inconnue au moment de la commande, est exclue. La date, les identifiants et la cible sont exclus des variables prédictives.''')
code('''display(frame[['distance_km', 'order_hour', 'target']].describe())
print('Vérification Haversine sur un degré à l’équateur :', haversine(0, 0, 0, 1), 'km')
display(frame[NUMERIC].corr(numeric_only=True))''')
md('''## 4. Explorer les livraisons

Les graphiques descriptifs utilisent les données nettoyées. Les relations observées sont associatives, pas causales. Ils ne servent pas à sélectionner les hyperparamètres à partir du test.''')
code('''fig, axes = plt.subplots(1, 3, figsize=(16, 4))
frame.target.hist(bins=25, ax=axes[0], color='#0071e3', edgecolor='white')
axes[0].set(title='Distribution des délais', xlabel='Durée (min)', ylabel='Livraisons')
frame.groupby('traffic').target.mean().sort_values().plot.bar(ax=axes[1], color='#0071e3')
axes[1].set(title='Durée moyenne par trafic', xlabel='Trafic', ylabel='Minutes')
frame.groupby('weather').target.mean().sort_values().plot.bar(ax=axes[2], color='#719bc4')
axes[2].set(title='Durée moyenne par météo', xlabel='Météo', ylabel='Minutes')
plt.tight_layout()
plt.show()
sample = frame.sample(min(2000, len(frame)), random_state=SEED)
plt.scatter(sample.distance_km, sample.target, alpha=.15, s=10, color='#0071e3')
plt.xlabel('Distance à vol d’oiseau (km)')
plt.ylabel('Durée observée (min)')
plt.title('Distance et durée : des facteurs multiples')
plt.show()''')
md('''## 5. Séparer sans fuite de données

Environ 80 % des livreurs servent à l’entraînement et 20 % au test (`GroupShuffleSplit`, graine 42). Un livreur n’apparaît jamais dans les deux ensembles, ce qui rend l’évaluation plus exigeante qu’une séparation aléatoire ligne par ligne. La proportion de lignes dépend du nombre de livraisons par livreur. Le test n’est utilisé ni pour ajuster les imputations ni pour choisir les hyperparamètres.''')
code('''train, test = split_data(frame)
assert set(train.Delivery_person_ID).isdisjoint(set(test.Delivery_person_ID))
assert set(FEATURES).isdisjoint({'target', 'Time_taken(min)', 'ID', 'Delivery_person_ID', 'Time_Order_picked'})
print(f'Entraînement : {len(train)} lignes ; test : {len(test)} lignes')
display(train[NUMERIC].describe())''')
md('''## 6. Ajuster les pipelines et entraîner les modèles

Chaque modèle possède son propre pipeline : imputation médiane et standardisation numériques ; imputation par modalité la plus fréquente et encodage one-hot catégoriels. L’encodeur peut gérer une catégorie inconnue sans erreur, mais l’API refuse explicitement les catégories absentes de l’entraînement.

La régression linéaire sert de référence. La forêt utilise 200 arbres, une profondeur maximale de 22 et au moins 3 observations par feuille. Ces paramètres sont fixes ; aucune recherche n’est effectuée sur le jeu de test.''')
code('''models = train_models(train)
display(models['Forêt aléatoire'])''')
md('''## 7. Évaluer : MAE, RMSE et R²

La MAE mesure l’écart absolu moyen en minutes ; la RMSE pénalise davantage les grandes erreurs. Plus ces valeurs sont faibles, mieux c’est. Le R² mesure la variance expliquée, peut être négatif et ne représente pas un taux d’estimations exactes. Les valeurs ci-dessous sont calculées uniquement après un entraînement réel.''')
code('''comparison, predictions = evaluate_models(models, test)
scores = pd.DataFrame(comparison).set_index('name')
display(scores)
scores[['mae', 'rmse']].plot.bar(color=['#0071e3', '#719bc4'])
plt.ylabel('Erreur (min)')
plt.title('Comparaison sur le même jeu de test')
plt.xticks(rotation=0)
plt.show()''')
md('''## 8. Prédictions et importance des variables

Les importances par diminution d’impureté sont agrégées par variable d’origine. Elles peuvent favoriser les variables continues et se répartir entre variables corrélées ; elles ne prouvent pas une causalité et ne constituent pas une explication individuelle d’une prédiction.''')
code('''fig, axes = plt.subplots(1, 2, figsize=(13, 5))
predicted = predictions['Forêt aléatoire']
axes[0].scatter(test.target, predicted, alpha=.15, s=9, color='#0071e3')
low = min(test.target.min(), predicted.min())
high = max(test.target.max(), predicted.max())
axes[0].plot([low, high], [low, high], '--', color='#6e6e73')
axes[0].set(title='Prédit vs. observé · test', xlabel='Durée observée (min)', ylabel='Durée prédite (min)')
importance = pd.DataFrame(feature_importance(models['Forêt aléatoire']))
importance.sort_values('importance').plot.barh(x='name', y='importance', ax=axes[1], color='#0071e3', legend=False)
axes[1].set(title='Importance agrégée des variables', ylabel='', xlabel='Importance relative')
plt.tight_layout()
plt.show()''')
md('''## 9. Sauvegarder le pipeline ajusté et les résultats

Un seul bundle Joblib contient le prétraitement ajusté, la forêt, les métadonnées et le rapport. L’API utilise directement ce bundle et n’effectue aucun réentraînement lors d’une requête. L’empreinte SHA-256 du CSV et la version de scikit-learn permettent d’identifier les données utilisées. Les graphiques de l’application sont alimentés par ce rapport réel.''')
code('''info, analytics = export_artifacts(frame, train, test, models, comparison, predictions, cleaning, CSV)
print('Version du modèle :', info['model_id'])
print('Empreinte du CSV :', info['source_sha256'])
print('Artefact :', ROOT / 'backend/models/delivery_model.joblib')
import joblib
bundle = joblib.load(ROOT / 'backend/models/delivery_model.joblib')
np.testing.assert_allclose(bundle['pipeline'].predict(test[FEATURES].head()), predicted[:5])
display(pd.Series(info['metrics']))''')
md('''## 10. Limites et déploiement responsable

Les livraisons concernent un contexte indien historique. Le jeu de test séparé par livreur ne mesure ni la généralisation future ni la validité en France ou au Maroc. Une validation temporelle, des tests par ville et une évaluation sur les données locales restent nécessaires avant un usage opérationnel.

La distance à vol d’oiseau ne décrit pas le réseau routier. Les coordonnées atypiques exclues, les imputations et les enregistrements manquants peuvent créer un biais. L’échelle d’état du véhicule 0–3 est codée et sa signification détaillée n’est pas documentée dans le CSV. Les notes et l’âge du livreur soulèvent des questions d’équité : aucune décision de recrutement, de rémunération ou de sanction ne doit être fondée sur ces estimations.

Le modèle ne consulte aucun trafic ni aucune météo en direct. Une durée estimée n’est pas une garantie. Les importances globales ne sont pas des explications causales. Les modèles et les métriques doivent être réévalués lorsque le contexte change.''')
notebook={'cells':cells,'metadata':{'kernelspec':{'display_name':'Python (DeliveryIQ)','language':'python','name':'python3'},'language_info':{'name':'python','version':'3.11'}},'nbformat':4,'nbformat_minor':5}
for i,cell in enumerate(cells):
    cell['id']=f'deliveryiq-{i:02d}'
path=Path(__file__).resolve().parents[1]/'notebooks'/'delivery_time_prediction.ipynb'
path.write_text(json.dumps(notebook,ensure_ascii=False,indent=1),encoding='utf-8')
print(path)
