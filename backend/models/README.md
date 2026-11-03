# Artefacts du modèle

Aucun modèle entraîné sur des données réelles n’est inclus : le téléchargement Kaggle était bloqué dans l’environnement de développement.

Depuis la racine du projet, après avoir importé le CSV officiel :

```powershell
.venv/Scripts/python.exe -m backend.train
```

Le pipeline ajusté et son rapport seront créés ici. Les tests utilisent des dossiers temporaires et ne remplissent jamais ce dossier avec des données synthétiques.
