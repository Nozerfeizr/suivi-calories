/* nutrition.js — moteur de calcul : dépense énergétique, objectifs macro, références micro.
   Toutes les valeurs de nutriments manipulées en interne sont EN GRAMMES pour 100 g
   d'aliment (même convention qu'OpenFoodFacts), converties à l'affichage. */
(function (global) {
  'use strict';

  /* ---------------------------------------------------------------- Activité */
  var ACTIVITY = [
    { id: 'sedentary', nap: 1.20, label: 'Sédentaire', hint: 'Bureau, très peu de marche, pas de sport' },
    { id: 'light',     nap: 1.375, label: 'Légèrement actif', hint: 'Sport léger 1 à 3 fois par semaine' },
    { id: 'moderate',  nap: 1.55, label: 'Modérément actif', hint: 'Sport 3 à 5 fois par semaine' },
    { id: 'active',    nap: 1.725, label: 'Très actif', hint: 'Sport intense 6 à 7 fois par semaine' },
    { id: 'athlete',   nap: 1.90, label: 'Extrêmement actif', hint: 'Travail physique ou 2 entraînements par jour' }
  ];

  var GOALS = [
    { id: 'cut',      label: 'Sèche / perte de poids', dir: -1 },
    { id: 'maintain', label: 'Maintien',               dir: 0 },
    { id: 'bulk',     label: 'Prise de masse',         dir: 1 }
  ];

  /* Vitesses proposées, en kg par semaine (valeur absolue). */
  var RATES = {
    cut:  [0.25, 0.5, 0.75, 1.0],
    bulk: [0.125, 0.25, 0.5],
    maintain: [0]
  };

  /* 1 kg de masse corporelle ≈ 7700 kcal. */
  var KCAL_PER_KG = 7700;

  /* ------------------------------------------------- Dépense énergétique */

  function mifflin(p) {
    var base = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age;
    return p.sex === 'female' ? base - 161 : base + 5;
  }

  function katch(p) {
    if (p.bodyFatPct == null || !isFinite(p.bodyFatPct)) return null;
    var lbm = p.weightKg * (1 - p.bodyFatPct / 100);
    return 370 + 21.6 * lbm;
  }

  /** Métabolisme de base (kcal/j). Katch-McArdle si le % de masse grasse est connu. */
  function bmr(p) {
    if (p.formula === 'katch') {
      var k = katch(p);
      if (k) return k;
    }
    return mifflin(p);
  }

  function napOf(id) {
    for (var i = 0; i < ACTIVITY.length; i++) if (ACTIVITY[i].id === id) return ACTIVITY[i].nap;
    return 1.375;
  }

  /** Dépense énergétique totale estimée (kcal/j). */
  function tdee(p) {
    return bmr(p) * napOf(p.activity);
  }

  /* ------------------------------------------------------- Objectif kcal */

  /**
   * Objectif calorique quotidien.
   * Garde-fous : déficit plafonné à 25 % de la dépense, jamais sous 1.1 × métabolisme
   * de base ; surplus plafonné à 20 %.
   */
  function calorieTarget(p, tdeeOverride) {
    var t = (tdeeOverride != null && isFinite(tdeeOverride)) ? tdeeOverride : tdee(p);
    var goal = p.goal || 'maintain';
    var rate = Math.abs(p.rateKgPerWeek || 0);
    var delta = rate * KCAL_PER_KG / 7;
    var target = t, capped = false, floored = false;

    if (goal === 'cut') {
      var maxDeficit = t * 0.25;
      if (delta > maxDeficit) { delta = maxDeficit; capped = true; }
      target = t - delta;
      var floor = bmr(p) * 1.1;
      if (target < floor) { target = floor; floored = true; }
    } else if (goal === 'bulk') {
      var maxSurplus = t * 0.20;
      if (delta > maxSurplus) { delta = maxSurplus; capped = true; }
      target = t + delta;
    }
    return { kcal: Math.round(target), tdee: Math.round(t), capped: capped, floored: floored,
             deltaKcal: Math.round(target - t) };
  }

  /* -------------------------------------------------------------- Macros */

  /** Protéines par kg recommandées par défaut selon l'objectif. */
  function defaultProteinPerKg(goal) {
    if (goal === 'cut') return 2.2;
    if (goal === 'bulk') return 2.0;
    return 1.8;
  }
  function defaultFatPct(goal) { return goal === 'cut' ? 25 : 30; }

  /**
   * Répartition des macronutriments.
   * Protéines d'abord (g/kg, sur la masse maigre si le % de MG est connu et l'IMC élevé),
   * puis lipides (% des calories, plancher 0.8 g/kg), glucides = le reste.
   */
  function macroTargets(p, kcal) {
    var refWeight = p.weightKg;
    /* Au-delà d'environ 30 % de masse grasse, calibrer les protéines sur un poids
       de référence plutôt que sur le poids total évite de surestimer le besoin. */
    if (p.bodyFatPct != null && p.bodyFatPct > 30) {
      var lbm = p.weightKg * (1 - p.bodyFatPct / 100);
      refWeight = lbm * 1.2;
    }
    var pPerKg = p.proteinPerKg != null ? p.proteinPerKg : defaultProteinPerKg(p.goal);
    var protein = Math.round(refWeight * pPerKg);

    var fatPct = p.fatPct != null ? p.fatPct : defaultFatPct(p.goal);
    var fat = Math.round(kcal * (fatPct / 100) / 9);
    var fatFloor = Math.round(refWeight * 0.8);
    if (fat < fatFloor) fat = fatFloor;

    var remaining = kcal - protein * 4 - fat * 9;
    var carbs = Math.round(remaining / 4);
    if (carbs < 0) carbs = 0;

    var fiber = Math.min(40, Math.max(25, Math.round(kcal / 1000 * 14)));

    return { kcal: Math.round(kcal), protein: protein, carbs: carbs, fat: fat, fiber: fiber,
             proteinPerKg: Math.round(pPerKg * 100) / 100, fatPct: fatPct, refWeight: Math.round(refWeight * 10) / 10 };
  }

  /* ------------------------------------------------------ Micronutriments
     offKey : nom du champ dans OpenFoodFacts (toujours en grammes / 100 g).
     unit   : unité d'affichage. kind : 'target' (atteindre) ou 'limit' (ne pas dépasser).
     Références : ANSES (références nutritionnelles pour la population) et EFSA,
     adulte ; ajustées plus bas selon le sexe et l'âge.                        */
  var MICROS = [
    /* -- Minéraux -- */
    { id: 'calcium',    off: 'calcium',    label: 'Calcium',    unit: 'mg', group: 'minerals', kind: 'target', m: 950,  f: 950 },
    { id: 'iron',       off: 'iron',       label: 'Fer',        unit: 'mg', group: 'minerals', kind: 'target', m: 11,   f: 16 },
    { id: 'magnesium',  off: 'magnesium',  label: 'Magnésium',  unit: 'mg', group: 'minerals', kind: 'target', m: 380,  f: 300 },
    { id: 'phosphorus', off: 'phosphorus', label: 'Phosphore',  unit: 'mg', group: 'minerals', kind: 'target', m: 550,  f: 550 },
    { id: 'potassium',  off: 'potassium',  label: 'Potassium',  unit: 'mg', group: 'minerals', kind: 'target', m: 3500, f: 3500 },
    { id: 'zinc',       off: 'zinc',       label: 'Zinc',       unit: 'mg', group: 'minerals', kind: 'target', m: 11,   f: 8 },
    { id: 'copper',     off: 'copper',     label: 'Cuivre',     unit: 'mg', group: 'minerals', kind: 'target', m: 1.9,  f: 1.5 },
    { id: 'manganese',  off: 'manganese',  label: 'Manganèse',  unit: 'mg', group: 'minerals', kind: 'target', m: 3,    f: 3 },
    { id: 'selenium',   off: 'selenium',   label: 'Sélénium',   unit: 'µg', group: 'minerals', kind: 'target', m: 70,   f: 70 },
    { id: 'iodine',     off: 'iodine',     label: 'Iode',       unit: 'µg', group: 'minerals', kind: 'target', m: 150,  f: 150 },
    { id: 'sodium',     off: 'sodium',     label: 'Sodium',     unit: 'mg', group: 'minerals', kind: 'limit',  m: 2300, f: 2300 },

    /* -- Vitamines -- */
    { id: 'vitamin-a',  off: 'vitamin-a',  label: 'Vitamine A', unit: 'µg', group: 'vitamins', kind: 'target', m: 750,  f: 650 },
    { id: 'vitamin-d',  off: 'vitamin-d',  label: 'Vitamine D', unit: 'µg', group: 'vitamins', kind: 'target', m: 15,   f: 15 },
    { id: 'vitamin-e',  off: 'vitamin-e',  label: 'Vitamine E', unit: 'mg', group: 'vitamins', kind: 'target', m: 10.5, f: 9.9 },
    { id: 'vitamin-k',  off: 'phylloquinone', label: 'Vitamine K', unit: 'µg', group: 'vitamins', kind: 'target', m: 70, f: 70 },
    { id: 'vitamin-c',  off: 'vitamin-c',  label: 'Vitamine C', unit: 'mg', group: 'vitamins', kind: 'target', m: 110,  f: 110 },
    { id: 'vitamin-b1', off: 'vitamin-b1', label: 'B1 Thiamine', unit: 'mg', group: 'vitamins', kind: 'target', m: 1.3, f: 1.1 },
    { id: 'vitamin-b2', off: 'vitamin-b2', label: 'B2 Riboflavine', unit: 'mg', group: 'vitamins', kind: 'target', m: 1.6, f: 1.5 },
    { id: 'vitamin-b3', off: 'vitamin-pp', label: 'B3 Niacine', unit: 'mg', group: 'vitamins', kind: 'target', m: 16,  f: 14 },
    { id: 'vitamin-b5', off: 'pantothenic-acid', label: 'B5 Ac. pantothénique', unit: 'mg', group: 'vitamins', kind: 'target', m: 5, f: 5 },
    { id: 'vitamin-b6', off: 'vitamin-b6', label: 'B6',         unit: 'mg', group: 'vitamins', kind: 'target', m: 1.7,  f: 1.6 },
    { id: 'vitamin-b9', off: 'vitamin-b9', label: 'B9 Folates', unit: 'µg', group: 'vitamins', kind: 'target', m: 330,  f: 330 },
    { id: 'vitamin-b12', off: 'vitamin-b12', label: 'B12',      unit: 'µg', group: 'vitamins', kind: 'target', m: 4,    f: 4 },

    /* -- Lipides et autres -- */
    { id: 'saturated-fat', off: 'saturated-fat', label: 'Acides gras saturés', unit: 'g', group: 'lipids', kind: 'limit', pctKcal: 10, kcalPerG: 9 },
    { id: 'monounsaturated-fat', off: 'monounsaturated-fat', label: 'Mono-insaturés', unit: 'g', group: 'lipids', kind: 'info' },
    { id: 'polyunsaturated-fat', off: 'polyunsaturated-fat', label: 'Poly-insaturés', unit: 'g', group: 'lipids', kind: 'info' },
    { id: 'omega-3', off: 'alpha-linolenic-acid', label: 'Oméga-3 ALA', unit: 'g', group: 'lipids', kind: 'target', pctKcal: 1, kcalPerG: 9 },
    { id: 'epa-dha', off: '@epa+dha', label: 'Oméga-3 EPA + DHA', unit: 'mg', group: 'lipids', kind: 'target', m: 500, f: 500 },
    { id: 'omega-6', off: 'linoleic-acid', label: 'Oméga-6 linoléique', unit: 'g', group: 'lipids', kind: 'target', pctKcal: 4, kcalPerG: 9 },
    { id: 'cholesterol', off: 'cholesterol', label: 'Cholestérol', unit: 'mg', group: 'lipids', kind: 'limit', m: 300, f: 300 },

    { id: 'sugars', off: 'sugars', label: 'Sucres', unit: 'g', group: 'other', kind: 'limit', pctKcal: 10, kcalPerG: 4 },
    { id: 'salt',   off: 'salt',   label: 'Sel',    unit: 'g', group: 'other', kind: 'limit', m: 6, f: 6 }
  ];

  var MICRO_BY_ID = {};
  MICROS.forEach(function (m) { MICRO_BY_ID[m.id] = m; });

  var GROUP_LABELS = { vitamins: 'Vitamines', minerals: 'Minéraux', lipids: 'Lipides & acides gras', other: 'Autres' };

  /** Facteur de conversion grammes → unité d'affichage. */
  function unitFactor(unit) {
    if (unit === 'mg') return 1000;
    if (unit === 'µg') return 1e6;
    return 1;
  }

  /**
   * Références micronutriments personnalisées, dans l'unité d'affichage de chaque micro.
   * Ajustements : fer chez la femme ménopausée, vitamine D et calcium après 70 ans,
   * cibles exprimées en pourcentage des calories (saturés, oméga) calculées sur l'objectif.
   */
  function microTargets(p, kcal) {
    var out = {};
    var female = p.sex === 'female';
    var age = p.age || 30;
    MICROS.forEach(function (m) {
      var v = null;
      if (m.pctKcal) {
        v = kcal * (m.pctKcal / 100) / m.kcalPerG;
      } else if (m.m != null) {
        v = female ? m.f : m.m;
      }
      if (v == null) { out[m.id] = null; return; }

      if (m.id === 'iron' && female && age >= 51) v = 11;
      if (m.id === 'vitamin-d' && age >= 70) v = 20;
      if (m.id === 'calcium' && age >= 70) v = 1200;
      if (m.id === 'calcium' && age <= 24) v = 1000;

      out[m.id] = Math.round(v * 1000) / 1000;
    });
    return out;
  }

  /** Objectif d'hydratation (ml/j), boissons uniquement. */
  function waterTarget(p) {
    var base = p.sex === 'female' ? 2000 : 2500;
    var fromWeight = p.weightKg * 30;
    return Math.round(Math.max(base, fromWeight) / 100) * 100;
  }

  /** Jeu d'objectifs complet pour un profil. */
  function buildTargets(p, tdeeOverride) {
    var ct = calorieTarget(p, tdeeOverride);
    var kcal = ct.kcal;
    if (p.manualTargets && p.customTargets && p.customTargets.kcal) {
      kcal = p.customTargets.kcal;
    }
    var macros = macroTargets(p, kcal);
    if (p.manualTargets && p.customTargets) {
      ['protein', 'carbs', 'fat', 'fiber'].forEach(function (k) {
        if (p.customTargets[k] != null && isFinite(p.customTargets[k])) macros[k] = p.customTargets[k];
      });
      macros.kcal = kcal;
    }
    return {
      bmr: Math.round(bmr(p)),
      tdee: ct.tdee,
      kcal: macros.kcal,
      deltaKcal: ct.deltaKcal,
      capped: ct.capped,
      floored: ct.floored,
      protein: macros.protein,
      carbs: macros.carbs,
      fat: macros.fat,
      fiber: macros.fiber,
      proteinPerKg: macros.proteinPerKg,
      fatPct: macros.fatPct,
      micros: microTargets(p, macros.kcal),
      waterMl: waterTarget(p)
    };
  }

  /* ----------------------------------------------- Projection de poids */

  /**
   * Date estimée d'atteinte du poids cible, à partir de l'écart calorique théorique.
   * Renvoie null si l'objectif est le maintien ou si la direction est incohérente.
   */
  function projection(p, targets) {
    if (!p.targetWeightKg || !isFinite(p.targetWeightKg)) return null;
    var diff = p.targetWeightKg - p.weightKg;
    if (Math.abs(diff) < 0.1) return { done: true };
    var perDay = targets.deltaKcal / KCAL_PER_KG;     /* kg/jour (signé) */
    if (perDay === 0) return null;
    if (diff / perDay <= 0) return null;               /* on s'éloigne de la cible */
    var days = Math.round(diff / perDay);
    if (days > 365 * 3) return null;
    var d = new Date();
    d.setDate(d.getDate() + days);
    return { days: days, date: d, weeklyKg: Math.round(perDay * 7 * 100) / 100 };
  }

  /* ------------------------------------- Dépense réelle observée (adaptatif)
     Compare l'apport moyen réellement enregistré à la variation de poids
     mesurée sur la même fenêtre : dépense ≈ apport moyen + (pente × 7700).   */

  /** Régression linéaire simple. points = [{x: jour, y: kg}] → pente en kg/jour. */
  function slope(points) {
    var n = points.length;
    if (n < 2) return null;
    var sx = 0, sy = 0, sxy = 0, sxx = 0;
    for (var i = 0; i < n; i++) { sx += points[i].x; sy += points[i].y; sxy += points[i].x * points[i].y; sxx += points[i].x * points[i].x; }
    var denom = n * sxx - sx * sx;
    if (denom === 0) return null;
    return (n * sxy - sx * sy) / denom;
  }

  /**
   * @param intakes  [{x: jour, kcal}] journées complètes enregistrées
   * @param weights  [{x: jour, y: kg}]
   * @returns {tdee, confidence, days} ou null si données insuffisantes
   */
  function observedTdee(intakes, weights) {
    if (!intakes || intakes.length < 10 || !weights || weights.length < 4) return null;
    var span = Math.max.apply(null, weights.map(function (w) { return w.x; })) -
               Math.min.apply(null, weights.map(function (w) { return w.x; }));
    if (span < 13) return null;                       /* au moins deux semaines */
    var s = slope(weights);
    if (s == null) return null;
    var avg = intakes.reduce(function (a, b) { return a + b.kcal; }, 0) / intakes.length;
    var est = avg - s * KCAL_PER_KG;
    if (!isFinite(est) || est < 800 || est > 7000) return null;
    var conf = intakes.length >= 21 && weights.length >= 8 ? 'high'
             : intakes.length >= 14 ? 'medium' : 'low';
    return { tdee: Math.round(est), confidence: conf, days: intakes.length,
             weeklyKg: Math.round(s * 7 * 100) / 100, avgIntake: Math.round(avg) };
  }

  /* ------------------------------------------------------------- Divers */

  /** Indice de masse corporelle. */
  function bmi(p) {
    if (!p.heightCm) return null;
    var h = p.heightCm / 100;
    return Math.round(p.weightKg / (h * h) * 10) / 10;
  }

  function bmiLabel(v) {
    if (v == null) return '';
    if (v < 18.5) return 'Insuffisance pondérale';
    if (v < 25) return 'Corpulence normale';
    if (v < 30) return 'Surpoids';
    return 'Obésité';
  }

  global.Nutrition = {
    ACTIVITY: ACTIVITY, GOALS: GOALS, RATES: RATES, MICROS: MICROS, MICRO_BY_ID: MICRO_BY_ID,
    GROUP_LABELS: GROUP_LABELS, KCAL_PER_KG: KCAL_PER_KG,
    bmr: bmr, tdee: tdee, napOf: napOf, calorieTarget: calorieTarget,
    macroTargets: macroTargets, microTargets: microTargets, buildTargets: buildTargets,
    defaultProteinPerKg: defaultProteinPerKg, defaultFatPct: defaultFatPct,
    unitFactor: unitFactor, waterTarget: waterTarget,
    projection: projection, observedTdee: observedTdee, slope: slope,
    bmi: bmi, bmiLabel: bmiLabel
  };
})(window);
