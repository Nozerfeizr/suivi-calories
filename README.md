# Suivi calories

Application web installable (PWA) de suivi alimentaire : journal des repas, calories,
macronutriments et micronutriments, scan de codes-barres et courbe de poids.

Pensée pour l'iPhone, en français, sans compte et sans serveur : **toutes les données
restent sur l'appareil** (stockage local du navigateur). Les seules requêtes réseau
vont à OpenFoodFacts pour identifier un produit.

## Fonctionnalités

**Objectifs**
- Métabolisme de base par Mifflin-St Jeor, ou Katch-McArdle si le taux de masse grasse est connu
- Dépense totale selon le niveau d'activité
- Objectif sèche / maintien / prise de masse, avec un rythme en kg par semaine
- Garde-fous : déficit plafonné à 25 %, jamais sous 1,1 × le métabolisme de base
- Répartition des macronutriments ajustable (g/kg de protéines, part des lipides)
- Références micronutriments ANSES / EFSA ajustées au sexe et à l'âge
- **Dépense réelle observée** : recalculée à partir de l'apport enregistré et de la
  variation de poids mesurée, pour corriger l'estimation théorique

**Journal**
- Quatre repas par jour, navigation libre entre les dates
- Scan de codes-barres par la caméra (EAN-13, EAN-8, UPC), saisie manuelle et lecture
  depuis une photo en secours
- Recherche parmi les produits OpenFoodFacts, par nom ou par marque (un bandeau
  propose les marques présentes dans les résultats, les produits vendus en France
  en premier), base d'aliments intégrée (149 aliments courants, disponible hors
  connexion), aliments personnalisés, favoris et récents
- Copie d'un repas vers un autre jour ou un autre repas, duplication d'une journée,
  repas types réutilisables

**Suivi**
- Chiffre du jour, jauge de calories, répartition des macronutriments
- Récapitulatif détaillé : macros, vitamines, minéraux, acides gras
- **Indicateur de couverture** : chaque micronutriment indique pour quelle part des
  calories du jour la donnée existe réellement, pour ne pas confondre une donnée
  manquante avec une carence
- Courbe de poids avec moyenne glissante sur 7 jours, repère d'objectif et projection
- Hydratation, notes quotidiennes, export et import des données en JSON

## Installation sur iPhone

1. Ouvrir l'adresse du site dans **Safari** (pas Chrome : seul Safari installe les PWA sur iOS)
2. Bouton **Partager** → **Sur l'écran d'accueil**
3. Lancer l'app depuis l'icône ; au premier scan, autoriser la caméra

## Développement

Site statique, sans étape de compilation. Pour le lancer en local :

```sh
python3 -m http.server 8099
```

La caméra exige `https` ou `localhost`.

| Fichier | Rôle |
|---|---|
| `js/nutrition.js` | Formules énergétiques, objectifs macro, références micro |
| `js/foods.js` | Base d'aliments intégrée |
| `js/store.js` | État et persistance locale |
| `js/off.js` | Client OpenFoodFacts (code-barres et recherche) |
| `js/scanner.js` | Lecture de codes-barres par la caméra |
| `js/ui.js` | Composants d'interface et graphiques |
| `js/app.js` | Écrans et navigation |

## Sources et limites

Données produits : [OpenFoodFacts](https://world.openfoodfacts.org), base collaborative
sous licence ouverte (ODbL) — les valeurs sont saisies par des contributeurs et peuvent
comporter des erreurs. Les micronutriments sont rarement imprimés sur les emballages :
ils sont alors reconstitués par OpenFoodFacts à partir de la liste d'ingrédients.
La base intégrée reprend des tables de composition de référence ; ce sont des moyennes.

Lecture de codes-barres : [ZXing](https://github.com/zxing-js/library) (Apache 2.0),
embarqué dans `vendor/`.

Cette application n'est pas un dispositif médical. En cas de pathologie, de grossesse
ou de trouble du comportement alimentaire, parlez-en à un professionnel de santé.
