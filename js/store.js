/* store.js — état de l'application et persistance locale.
   Tout reste sur l'appareil (localStorage). Rien n'est envoyé à un serveur,
   hormis les requêtes de recherche de produits vers OpenFoodFacts.         */
(function (global) {
  'use strict';

  var KEY = 'kcal.v1';
  var MEALS = [
    { id: 'breakfast', label: 'Petit-déjeuner', icon: '☕' },
    { id: 'lunch',     label: 'Déjeuner',       icon: '🍽️' },
    { id: 'dinner',    label: 'Dîner',          icon: '🌙' },
    { id: 'snack',     label: 'Collations',     icon: '🍎' }
  ];

  /* ------------------------------------------------------------- Dates */
  function iso(d) {
    d = d || new Date();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }
  function parseISO(s) {
    var p = s.split('-');
    return new Date(+p[0], +p[1] - 1, +p[2]);
  }
  function shiftDate(s, n) {
    var d = parseISO(s);
    d.setDate(d.getDate() + n);
    return iso(d);
  }
  /** Nombre de jours depuis l'époque, pour les régressions. */
  function dayNumber(s) { return Math.round(parseISO(s).getTime() / 86400000); }

  /* ---------------------------------------------------------- État par défaut */
  function defaultState() {
    return {
      version: 2,
      profile: {
        sex: 'male', age: 25, heightCm: 175, weightKg: 70,
        bodyFatPct: null, formula: 'mifflin', activity: 'moderate',
        goal: 'maintain', rateKgPerWeek: 0, targetWeightKg: null,
        proteinPerKg: null, fatPct: null,
        manualTargets: false, customTargets: null,
        useObservedTdee: false,
        onboarded: false
      },
      days: {},          /* 'YYYY-MM-DD' -> { meals: {...}, water: ml, note } */
      weights: {},       /* 'YYYY-MM-DD' -> kg */
      foods: {},         /* key -> aliment (base, OFF ou personnalisé) */
      savedMeals: [],    /* modèles de repas réutilisables */
      recents: [],       /* clés d'aliments récemment utilisés */
      favorites: [],
      settings: { theme: 'auto', hapticsOn: true, lastMealTab: null }
    };
  }

  var state = null;
  var listeners = [];
  var saveTimer = null;
  var quotaWarned = false;

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        state = Object.assign(defaultState(), parsed);
        state.profile = Object.assign(defaultState().profile, parsed.profile || {});
        state.settings = Object.assign(defaultState().settings, parsed.settings || {});
      } else {
        state = defaultState();
      }
    } catch (e) {
      console.warn('État illisible, réinitialisation', e);
      state = defaultState();
    }
    migrate();
    return state;
  }

  /* Corrections appliquées aux données déjà enregistrées. */
  function migrate() {
    if (state.version >= 2) return;
    /* v2 : l'unité des produits scannés était déduite d'un test trop large sur
       les catégories ; presque tous les aliments végétaux étaient comptés en
       millilitres. On la redéduit de la quantité inscrite sur l'emballage.  */
    Object.keys(state.foods || {}).forEach(function (k) {
      var f = state.foods[k];
      if (!f || f.source !== 'off' || f.custom) return;
      f.unit = /[\d\s](ml|cl|l)\b/.test(String(f.quantity || '').toLowerCase()) ? 'ml' : 'g';
    });
    state.version = 2;
    saveNow();
  }

  function saveNow() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      quotaWarned = false;
    } catch (e) {
      if (!quotaWarned) {
        quotaWarned = true;
        global.dispatchEvent(new CustomEvent('kcal:storage-full'));
      }
      console.error('Sauvegarde impossible', e);
    }
  }

  /** Sauvegarde différée puis notification des vues abonnées. */
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, 250);
    listeners.forEach(function (fn) { try { fn(); } catch (e) { console.error(e); } });
  }

  function subscribe(fn) { listeners.push(fn); }

  /* ------------------------------------------------------------ Journée */
  function emptyDay() {
    var m = {};
    MEALS.forEach(function (x) { m[x.id] = []; });
    return { meals: m, water: 0, note: '' };
  }

  function getDay(date, create) {
    var d = state.days[date];
    if (!d) {
      if (!create) return emptyDay();
      d = state.days[date] = emptyDay();
    }
    MEALS.forEach(function (x) { if (!d.meals[x.id]) d.meals[x.id] = []; });
    return d;
  }

  function hasDay(date) {
    var d = state.days[date];
    if (!d) return false;
    return MEALS.some(function (m) { return (d.meals[m.id] || []).length > 0; });
  }

  /* ------------------------------------------------------------ Aliments */

  /** Enregistre un aliment dans l'index partagé et renvoie sa clé. */
  function putFood(food) {
    if (!food.key) food.key = 'custom:' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    state.foods[food.key] = food;
    return food.key;
  }

  function getFood(key) {
    if (state.foods[key]) return state.foods[key];
    if (global.FoodBase && global.FoodBase.BY_KEY[key]) return global.FoodBase.BY_KEY[key];
    return null;
  }

  function touchRecent(key) {
    state.recents = [key].concat(state.recents.filter(function (k) { return k !== key; })).slice(0, 40);
  }

  function toggleFavorite(key) {
    var i = state.favorites.indexOf(key);
    if (i >= 0) state.favorites.splice(i, 1); else state.favorites.unshift(key);
    save();
  }

  function isFavorite(key) { return state.favorites.indexOf(key) >= 0; }

  /** Supprime les aliments de l'index qui ne sont plus référencés nulle part. */
  function pruneFoods() {
    var used = {};
    Object.keys(state.days).forEach(function (d) {
      MEALS.forEach(function (m) {
        (state.days[d].meals[m.id] || []).forEach(function (e) { used[e.k] = 1; });
      });
    });
    state.savedMeals.forEach(function (sm) { sm.items.forEach(function (e) { used[e.k] = 1; }); });
    state.favorites.forEach(function (k) { used[k] = 1; });
    state.recents.slice(0, 20).forEach(function (k) { used[k] = 1; });
    var removed = 0;
    Object.keys(state.foods).forEach(function (k) {
      if (!used[k] && k.indexOf('custom:') !== 0) { delete state.foods[k]; removed++; }
    });
    if (removed) save();
    return removed;
  }

  /* -------------------------------------------------------------- Entrées */

  function newId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  /**
   * Ajoute un aliment à un repas.
   * @param grams quantité en grammes (ou millilitres pour les boissons)
   * @param portionLabel libellé de la portion choisie, affiché tel quel
   */
  function addEntry(date, mealId, food, grams, portionLabel) {
    var key = food.key && state.foods[food.key] ? food.key
            : (global.FoodBase && global.FoodBase.BY_KEY[food.key] ? food.key : putFood(food));
    if (!state.foods[key] && !(global.FoodBase && global.FoodBase.BY_KEY[key])) putFood(food);
    var day = getDay(date, true);
    day.meals[mealId].push({ id: newId(), k: key, q: Math.round(grams * 10) / 10, p: portionLabel || null });
    touchRecent(key);
    save();
  }

  function addEntries(date, mealId, entries) {
    var day = getDay(date, true);
    entries.forEach(function (e) {
      day.meals[mealId].push({ id: newId(), k: e.k, q: e.q, p: e.p || null });
      touchRecent(e.k);
    });
    save();
  }

  function removeEntry(date, mealId, entryId) {
    var day = getDay(date, true);
    day.meals[mealId] = day.meals[mealId].filter(function (e) { return e.id !== entryId; });
    save();
  }

  function updateEntry(date, mealId, entryId, grams, portionLabel) {
    var day = getDay(date, true);
    day.meals[mealId].forEach(function (e) {
      if (e.id === entryId) { e.q = Math.round(grams * 10) / 10; e.p = portionLabel || null; }
    });
    save();
  }

  function moveEntry(date, fromMeal, entryId, toMeal) {
    var day = getDay(date, true);
    var e = day.meals[fromMeal].filter(function (x) { return x.id === entryId; })[0];
    if (!e) return;
    day.meals[fromMeal] = day.meals[fromMeal].filter(function (x) { return x.id !== entryId; });
    day.meals[toMeal].push(e);
    save();
  }

  /** Copie (sans déplacer) le contenu d'un repas vers un autre jour / repas. */
  function copyMeal(fromDate, fromMeal, toDate, toMeal, mode) {
    var src = getDay(fromDate).meals[fromMeal] || [];
    if (!src.length) return 0;
    var day = getDay(toDate, true);
    if (mode === 'replace') day.meals[toMeal] = [];
    src.forEach(function (e) {
      day.meals[toMeal].push({ id: newId(), k: e.k, q: e.q, p: e.p });
    });
    save();
    return src.length;
  }

  /** Copie une journée entière vers une autre date. */
  function copyDay(fromDate, toDate, mode) {
    var src = getDay(fromDate);
    var dst = getDay(toDate, true);
    var n = 0;
    MEALS.forEach(function (m) {
      if (mode === 'replace') dst.meals[m.id] = [];
      (src.meals[m.id] || []).forEach(function (e) {
        dst.meals[m.id].push({ id: newId(), k: e.k, q: e.q, p: e.p });
        n++;
      });
    });
    save();
    return n;
  }

  function clearMeal(date, mealId) {
    getDay(date, true).meals[mealId] = [];
    save();
  }

  /* -------------------------------------------------- Repas enregistrés */

  function saveMealTemplate(name, date, mealId) {
    var items = (getDay(date).meals[mealId] || []).map(function (e) { return { k: e.k, q: e.q, p: e.p }; });
    if (!items.length) return null;
    var tpl = { id: newId(), name: name, items: items, createdAt: Date.now() };
    state.savedMeals.unshift(tpl);
    save();
    return tpl;
  }

  function deleteMealTemplate(id) {
    state.savedMeals = state.savedMeals.filter(function (m) { return m.id !== id; });
    save();
  }

  function applyMealTemplate(tplId, date, mealId) {
    var tpl = state.savedMeals.filter(function (m) { return m.id === tplId; })[0];
    if (!tpl) return 0;
    addEntries(date, mealId, tpl.items);
    return tpl.items.length;
  }

  /* ----------------------------------------------------------- Nutrition */

  /** Somme des nutriments d'une liste d'entrées (clés OpenFoodFacts, en grammes). */
  function sumEntries(entries) {
    var out = { 'energy-kcal': 0, proteins: 0, carbohydrates: 0, fat: 0 };
    (entries || []).forEach(function (e) {
      var f = getFood(e.k);
      if (!f) return;
      var factor = e.q / 100;
      var n = f.per100 || {};
      for (var key in n) {
        var v = n[key];
        if (typeof v !== 'number' || !isFinite(v)) continue;
        out[key] = (out[key] || 0) + v * factor;
      }
    });
    return out;
  }

  function dayEntries(date) {
    var d = getDay(date), all = [];
    MEALS.forEach(function (m) { all = all.concat(d.meals[m.id] || []); });
    return all;
  }

  function dayTotals(date) { return sumEntries(dayEntries(date)); }

  function mealTotals(date, mealId) { return sumEntries(getDay(date).meals[mealId] || []); }

  /**
   * Part des calories de la journée provenant d'aliments pour lesquels ce
   * nutriment est renseigné. Sans cette information, un micronutriment affiché
   * à zéro se confond avec une carence alors que la donnée manque simplement.
   * @returns 0 à 1, ou null si la journée est vide
   */
  function nutrientCoverage(date, offKey) {
    var entries = dayEntries(date);
    if (!entries.length) return null;
    var withData = 0, total = 0, nWith = 0, n = 0;
    entries.forEach(function (e) {
      var f = getFood(e.k);
      if (!f) return;
      var per = f.per100 || {};
      var kc = (per['energy-kcal'] || 0) * e.q / 100;
      var v = per[offKey];
      if (offKey === '@epa+dha' && v == null) {
        v = per['eicosapentaenoic-acid'] != null ? per['eicosapentaenoic-acid'] : per['docosahexaenoic-acid'];
      }
      total += kc; n++;
      if (v != null) { withData += kc; nWith++; }
    });
    if (total > 0) return withData / total;
    return n ? nWith / n : null;
  }

  /** Un aliment du jour a-t-il des micronutriments seulement estimés ? */
  function dayHasEstimated(date) {
    return dayEntries(date).some(function (e) {
      var f = getFood(e.k);
      return f && f.microsEstimated;
    });
  }

  /* --------------------------------------------------------------- Poids */

  function setWeight(date, kg) {
    if (kg == null || !isFinite(kg)) delete state.weights[date];
    else state.weights[date] = Math.round(kg * 10) / 10;
    /* Le poids du profil suit toujours la dernière pesée enregistrée. */
    var all = weightSeries();
    if (all.length) state.profile.weightKg = all[all.length - 1].kg;
    save();
  }

  /** Série de pesées triée par date croissante. */
  function weightSeries() {
    return Object.keys(state.weights).sort().map(function (d) {
      return { date: d, kg: state.weights[d], x: dayNumber(d) };
    });
  }

  /** Moyenne glissante sur n jours, pour lisser les variations d'eau. */
  function weightMovingAverage(n) {
    var s = weightSeries();
    return s.map(function (pt, i) {
      var from = pt.x - (n - 1), acc = 0, c = 0;
      for (var j = 0; j <= i; j++) {
        if (s[j].x >= from) { acc += s[j].kg; c++; }
      }
      return { date: pt.date, x: pt.x, kg: c ? acc / c : pt.kg };
    });
  }

  /* -------------------------------------------------- Dépense observée */

  /** Journées où au moins 1 200 kcal ont été enregistrées, sur la fenêtre donnée. */
  function intakeSeries(days) {
    var out = [], today = iso();
    for (var i = 0; i < days; i++) {
      var d = shiftDate(today, -i);
      if (!hasDay(d)) continue;
      var t = dayTotals(d)['energy-kcal'] || 0;
      if (t < 1200) continue;
      out.push({ date: d, x: dayNumber(d), kcal: t });
    }
    return out;
  }

  function observedTdee(days) {
    days = days || 28;
    var intakes = intakeSeries(days);
    var cutoff = dayNumber(shiftDate(iso(), -days));
    var weights = weightSeries().filter(function (w) { return w.x >= cutoff; })
                                .map(function (w) { return { x: w.x, y: w.kg }; });
    return global.Nutrition.observedTdee(intakes, weights);
  }

  /* ------------------------------------------------------------ Objectifs */

  function targets() {
    var p = state.profile;
    var override = null;
    if (p.useObservedTdee) {
      var o = observedTdee(28);
      if (o) override = o.tdee;
    }
    return global.Nutrition.buildTargets(p, override);
  }

  /* ---------------------------------------------------- Export / import */

  function exportJSON() {
    return JSON.stringify({ app: 'kcal-tracker', exportedAt: new Date().toISOString(), state: state }, null, 1);
  }

  function importJSON(text) {
    var data = JSON.parse(text);
    var s = data.state || data;
    if (!s || typeof s !== 'object' || !s.profile) throw new Error('Fichier non reconnu');
    state = Object.assign(defaultState(), s);
    state.profile = Object.assign(defaultState().profile, s.profile || {});
    state.settings = Object.assign(defaultState().settings, s.settings || {});
    saveNow();
    listeners.forEach(function (fn) { fn(); });
  }

  function resetAll() {
    state = defaultState();
    saveNow();
    listeners.forEach(function (fn) { fn(); });
  }

  /** Taille approximative occupée dans le stockage local, en kilo-octets. */
  function storageKB() {
    try { return Math.round((localStorage.getItem(KEY) || '').length / 1024); }
    catch (e) { return 0; }
  }

  global.Store = {
    MEALS: MEALS,
    iso: iso, parseISO: parseISO, shiftDate: shiftDate, dayNumber: dayNumber,
    load: load, save: save, saveNow: saveNow, subscribe: subscribe,
    get state() { return state; },
    getDay: getDay, hasDay: hasDay,
    putFood: putFood, getFood: getFood, touchRecent: touchRecent,
    toggleFavorite: toggleFavorite, isFavorite: isFavorite, pruneFoods: pruneFoods,
    addEntry: addEntry, addEntries: addEntries, removeEntry: removeEntry,
    updateEntry: updateEntry, moveEntry: moveEntry,
    copyMeal: copyMeal, copyDay: copyDay, clearMeal: clearMeal,
    saveMealTemplate: saveMealTemplate, deleteMealTemplate: deleteMealTemplate,
    applyMealTemplate: applyMealTemplate,
    sumEntries: sumEntries, dayTotals: dayTotals, mealTotals: mealTotals,
    nutrientCoverage: nutrientCoverage,
    dayEntries: dayEntries, dayHasEstimated: dayHasEstimated,
    setWeight: setWeight, weightSeries: weightSeries, weightMovingAverage: weightMovingAverage,
    intakeSeries: intakeSeries, observedTdee: observedTdee,
    targets: targets,
    exportJSON: exportJSON, importJSON: importJSON, resetAll: resetAll, storageKB: storageKB
  };
})(window);
