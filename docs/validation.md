# Vérification de DeliveryIQ

- Compilation de production Next.js réussie sur les cinq routes, avec vérification TypeScript.
- Cinq tests Python réussis : distance/heure, nettoyage et séparation des livreurs, schéma CSV, erreurs API, sauvegarde/rechargement et inférence réelle d’un pipeline ajusté sur une fixture de test temporaire.
- Tests Chromium réussis sur les cinq pages : images locales chargées, interface française, absence de débordement à 1440 et 390 px, thème sauvegardé, navigation mobile, réduction des animations et états d’indisponibilité explicites.
- Audit axe-core : aucune violation détectée dans les états testés pour les règles WCAG A/AA et 2.1 AA, après correction du contraste des boutons sombres. Lien d’évitement vérifié au clavier.
- Test navigateur avec serveur synthétique isolé : la durée affichée correspond à la sortie du pipeline ajusté ; une modification invalide le résultat ; la remise à zéro fonctionne ; les six graphiques et la comparaison des modèles s’affichent sans erreur JavaScript.
- Notebook validé avec nbformat : 21 cellules. Aucun résultat d’entraînement réel n’est présenté.
- Cinq images originales générées avec OpenAI Image, enregistrées en WebP dans `frontend/public/images/`, environ 455 Ko au total. Rendu ordinateur et mobile inspecté par captures Chromium.

## Limite restante

Le CSV réel Kaggle n’a pas pu être téléchargé depuis cet environnement. Le modèle de production est absent et ses métriques ne sont pas connues. Il reste à importer `data/train.csv` et à exécuter `python -m backend.train` ou le notebook. Aucun résultat des fixtures de test n’est installé dans `backend/models/` ni exposé par le service normal.

Les graphiques et les résultats ont été vérifiés avec une fixture synthétique pour contrôler le logiciel ; cela ne mesure pas les performances du modèle sur les livraisons Kaggle. Une validation temporelle et locale reste nécessaire avant un usage opérationnel.
