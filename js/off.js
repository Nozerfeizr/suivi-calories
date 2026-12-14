/* off.js — client OpenFoodFacts.
   Deux usages : recherche d'un produit par code-barres (scan) et recherche
   texte. Les réponses sont mises en cache localement, ce qui rend les
   produits déjà vus disponibles hors connexion.

   OpenFoodFacts est une base collaborative sous licence ouverte. Les
   quotas publics sont respectés : recherche limitée côté client, et
   l'application s'identifie dans ses requêtes.                            */
(function (global) {
  'use strict';

  var APP = 'KcalTracker';
  var VERSION = '1.0';
  var BASE = 'https://world.openfoodfacts.org';

  var PRODUCT_FIELDS = [
    'code', 'product_name', 'product_name_fr', 'generic_name_fr', 'brands',
    'quantity', 'product_quantity_unit', 'serving_size', 'serving_quantity',
    'nutriscore_grade', 'nova_group', 'ecoscore_grade',
    'image_small_url', 'image_front_small_url', 'categories_tags',
    'nutriments', 'no_nutrition_data', 'allergens_tags', 'ingredients_text_fr'
  ].join(',');

  /* Champs micronutriments repris tels quels depuis OpenFoodFacts. */
  var MICRO_KEYS = [
    'calcium', 'iron', 'magnesium', 'phosphorus', 'potassium', 'zinc', 'copper',
    'manganese', 'selenium', 'iodine', 'chloride',
    'vitamin-a', 'vitamin-d', 'vitamin-e', 'phylloquinone', 'vitamin-c',
    'vitamin-b1', 'vitamin-b2', 'vitamin-pp', 'pantothenic-acid', 'vitamin-b6',
    'vitamin-b9', 'vitamin-b12',
    'monounsaturated-fat', 'polyunsaturated-fat', 'alpha-linolenic-acid',
    'linoleic-acid', 'eicosapentaenoic-acid', 'docosahexaenoic-acid',
    'cholesterol', 'alcohol', 'water', 'starch', 'polyols'
  ];

  var MACRO_KEYS = ['proteins', 'carbohydrates', 'fat', 'fiber', 'sugars', 'saturated-fat', 'salt', 'sodium'];

  /** `brands` arrive tantôt en chaîne « a, b », tantôt en tableau « xx:a ». */
  function brandOf(b) {
    if (!b) return '';
    var first = Array.isArray(b) ? (b[0] || '') : String(b).split(',')[0];
    var name = String(first).replace(/^[a-z]{2}:/, '').trim();
    /* Beaucoup de marques sont enregistrées tout en minuscules, parfois sous
       leur forme « michel-et-augustin ». On les remet en forme sans toucher
       aux mots de liaison. */
    if (name && name === name.toLowerCase()) {
      var SMALL = { et: 1, de: 1, du: 1, des: 1, la: 1, le: 1, les: 1, au: 1, aux: 1,
                    di: 1, da: 1, del: 1, of: 1, and: 1, the: 1, 'à': 1, en: 1 };
      var i = 0;
      name = name.replace(/[^\s-]+/g, function (w) {
        i++;
        if (i > 1 && SMALL[w]) return w;
        return w.charAt(0).toUpperCase() + w.slice(1);
      });
    }
    return name;
  }

  function num(v) {
    var n = typeof v === 'string' ? parseFloat(v.replace(',', '.')) : v;
    return (typeof n === 'number' && isFinite(n)) ? n : null;
  }

  /* Catégories de boissons d'OpenFoodFacts, comparées à l'identique.
     Surtout pas de test par sous-chaîne : presque tous les aliments végétaux
     portent « en:plant-based-foods-and-beverages », ce qui faisait passer un
     muesli ou des pâtes pour une boisson, et affichait des grammes en ml.   */
  var DRINK_TAGS = {
    'en:beverages': 1, 'en:non-alcoholic-beverages': 1, 'en:alcoholic-beverages': 1,
    'en:waters': 1, 'en:mineral-waters': 1, 'en:spring-waters': 1, 'en:flavored-waters': 1,
    'en:sodas': 1, 'en:soft-drinks': 1, 'en:carbonated-drinks': 1,
    'en:fruit-juices': 1, 'en:juices-and-nectars': 1, 'en:fruit-nectars': 1,
    'en:plant-based-beverages': 1, 'en:hot-beverages': 1, 'en:coffees': 1,
    'en:teas': 1, 'en:iced-teas': 1, 'en:infusions': 1,
    'en:energy-drinks': 1, 'en:sports-drinks': 1, 'en:syrups': 1,
    'en:milks': 1, 'en:dairy-drinks': 1, 'en:fermented-milk-products-drinks': 1,
    'en:beers': 1, 'en:wines': 1, 'en:spirits': 1
  };

  /** Le produit se compte-t-il en millilitres ? */
  function isDrinkOf(p) {
    var tags = p.categories_tags || [];
    for (var i = 0; i < tags.length; i++) {
      if (DRINK_TAGS[tags[i]]) return true;
    }
    /* Sans catégorie exploitable, l'unité du conditionnement tranche :
       OpenFoodFacts la normalise en « g » ou « ml ». */
    var u = String(p.product_quantity_unit || '').toLowerCase();
    if (u === 'ml' || u === 'cl' || u === 'l') return true;
    if (u === 'g' || u === 'kg') return false;
    return /[\d\s](ml|cl|l)\b/.test(String(p.quantity || '').toLowerCase());
  }

  /** Énergie en kcal pour 100 g/ml, ou `null` si le produit n'en déclare pas. */
  function kcalOf(n, sf) {
    var order = ['energy-kcal_100g', 'energy-kj_100g', 'energy_100g',
                 'energy-kcal_prepared_100g', 'energy-kj_prepared_100g', 'energy_prepared_100g'];
    for (var i = 0; i < order.length; i++) {
      var v = num(n[order[i]]);
      if (v == null) continue;
      var kcal = order[i].indexOf('kj') >= 0 || order[i].indexOf('energy_') === 0 ? Math.round(v / 4.184) : v;
      return { kcal: kcal, prepared: order[i].indexOf('prepared') >= 0 };
    }
    if (sf) {
      var srv = ['energy-kcal_serving', 'energy-kj_serving', 'energy_serving',
                 'energy-kcal_prepared_serving', 'energy-kj_prepared_serving'];
      for (var j = 0; j < srv.length; j++) {
        var w = num(n[srv[j]]);
        if (w == null) continue;
        var k2 = srv[j].indexOf('kj') >= 0 || srv[j].indexOf('energy_') === 0 ? w / 4.184 : w;
        return { kcal: Math.round(k2 * sf), prepared: srv[j].indexOf('prepared') >= 0 };
      }
    }
    return null;
  }

  /**
   * Transforme une fiche produit OpenFoodFacts en aliment utilisable.
   * Les valeurs mesurées priment ; les micronutriments manquants sont
   * complétés par l'estimation calculée à partir de la liste d'ingrédients
   * (champ `nutriments_estimated`), ce qui est signalé à l'utilisateur.
   */
  function toFood(p) {
    var n = p.nutriments || {};
    var est = p.nutriments_estimated || {};
    var per = {};
    var estimatedUsed = false;
    var preparedUsed = false;

    var name = p.product_name_fr || p.product_name || p.generic_name_fr || ('Produit ' + p.code);

    /* Le poids d'une portion sert aussi à ramener à 100 g les fiches dont les
       valeurs ne sont données que par portion. */
    var servingG = num(p.serving_quantity);
    if (servingG == null && p.serving_size) {
      /* `serving_quantity` est souvent absent : on relit « 15 g », « 25 ml »… */
      var ms = String(p.serving_size).toLowerCase().replace(',', '.').match(/([\d.]+)\s*(g|ml|cl)\b/);
      if (ms) servingG = parseFloat(ms[1]) * ({ g: 1, ml: 1, cl: 10 }[ms[2]]);
    }
    var sf = (servingG && servingG > 0 && servingG < 5000) ? 100 / servingG : null;

    /* Valeur pour 100 g, par ordre de fiabilité décroissante : telle que
       mesurée, puis ramenée de la portion, puis celle du produit préparé
       (soupes, pâtes, plats à réchauffer — OpenFoodFacts les range à part,
       et les ignorer affichait ces produits à 0 kcal), puis l'estimation
       reconstituée depuis la liste d'ingrédients. */
    function take(k) {
      var v = num(n[k + '_100g']);
      if (v != null) return v;
      if (sf) {
        v = num(n[k + '_serving']);
        if (v != null) return v * sf;
      }
      v = num(n[k + '_prepared_100g']);
      if (v != null) { preparedUsed = true; return v; }
      if (sf) {
        v = num(n[k + '_prepared_serving']);
        if (v != null) { preparedUsed = true; return v * sf; }
      }
      v = num(est[k + '_100g']);
      if (v != null) { estimatedUsed = true; return v; }
      return null;
    }

    var energy = kcalOf(n, sf);
    if (energy && energy.prepared) preparedUsed = true;

    MACRO_KEYS.forEach(function (k) {
      var v = take(k);
      if (v != null) per[k] = v;
    });
    if (per.salt == null && per.sodium != null) per.salt = per.sodium * 2.5;
    if (per.sodium == null && per.salt != null) per.sodium = per.salt / 2.5;

    MICRO_KEYS.forEach(function (k) {
      var v = take(k);
      if (v != null) per[k] = v;
    });

    var epa = per['eicosapentaenoic-acid'], dha = per['docosahexaenoic-acid'];
    if (epa != null || dha != null) per['@epa+dha'] = (epa || 0) + (dha || 0);

    /* Dernier recours : l'énergie recalculée depuis les macronutriments
       (facteurs d'Atwater), signalée comme telle. */
    var kcal = energy ? energy.kcal : null;
    var energyComputed = false;
    if (kcal == null && (per.proteins != null || per.carbohydrates != null || per.fat != null)) {
      kcal = Math.round((per.proteins || 0) * 4 + (per.carbohydrates || 0) * 4 +
                        (per.fat || 0) * 9 + (per.alcohol || 0) * 7);
      energyComputed = true;
    }
    /* Un produit sans aucune valeur n'est pas un produit à 0 kcal : il doit
       être signalé, pas compté pour zéro. */
    var hasNutrition = p.no_nutrition_data !== 'on' &&
      (kcal != null || per.proteins != null || per.carbohydrates != null || per.fat != null);
    per['energy-kcal'] = kcal == null ? 0 : kcal;

    var portions = [];
    if (servingG && servingG > 0 && servingG < 2000) {
      /* L'étiquette de portion est reprise telle quelle quand elle se suffit
         à elle-même, pour ne pas écrire « 1 portion (1 portion (330 ml)) ». */
      var ss = String(p.serving_size || '').trim();
      var label = !ss ? '1 portion'
        : /portion|part|tranche|verre|pi[eè]ce|unit|biscuit|carr[ée]|cuill/i.test(ss) ? ss
        : '1 portion (' + ss + ')';
      portions.push({ label: label, g: servingG });
    }

    /* Déduit le volume total du conditionnement, utile pour « toute la boîte ». */
    var qty = (p.quantity || '').toLowerCase().replace(',', '.');
    var mq = qty.match(/([\d.]+)\s*(g|kg|ml|cl|l)\b/);
    if (mq) {
      var val = parseFloat(mq[1]);
      var mult = { g: 1, kg: 1000, ml: 1, cl: 10, l: 1000 }[mq[2]];
      var total = val * mult;
      if (total > 0 && total <= 5000) portions.push({ label: 'Tout (' + p.quantity + ')', g: total });
    }

    return {
      key: 'off:' + p.code,
      source: 'off',
      barcode: p.code,
      name: name,
      brand: brandOf(p.brands),
      quantity: p.quantity || '',
      unit: isDrinkOf(p) ? 'ml' : 'g',
      servingG: servingG || null,
      per100: per,
      portions: portions,
      nutriscore: p.nutriscore_grade || null,
      nova: p.nova_group || null,
      image: p.image_front_small_url || p.image_small_url || null,
      hasNutrition: hasNutrition,
      microsEstimated: estimatedUsed,
      preparedValues: preparedUsed,
      energyComputed: energyComputed,
      allergens: (p.allergens_tags || []).map(function (a) { return a.replace(/^..:/, ''); }),
      fetchedAt: Date.now()
    };
  }

  function url(path, params) {
    var q = Object.assign({ app_name: APP, app_version: VERSION }, params || {});
    var s = Object.keys(q).map(function (k) {
      return encodeURIComponent(k) + '=' + encodeURIComponent(q[k]);
    }).join('&');
    return BASE + path + (path.indexOf('?') >= 0 ? '&' : '?') + s;
  }

  function fetchJSON(u, timeoutMs) {
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var t = setTimeout(function () { if (ctrl) ctrl.abort(); }, timeoutMs || 12000);
    return fetch(u, {
      signal: ctrl ? ctrl.signal : undefined,
      headers: { 'Accept': 'application/json' }
    }).then(function (r) {
      clearTimeout(t);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }, function (e) { clearTimeout(t); throw e; });
  }

  /* ----------------------------------------------------- Code-barres */

  /**
   * Cherche un produit par code-barres.
   * @returns Promise<{food, cached}> — rejette avec code 'notfound' | 'offline' | 'error'
   */
  function getProduct(barcode) {
    barcode = String(barcode).trim();
    var cached = global.Store && global.Store.state.foods['off:' + barcode];

    return fetchJSON(url('/api/v2/product/' + encodeURIComponent(barcode) + '.json', { fields: PRODUCT_FIELDS }))
      .then(function (d) {
        if (!d || d.status === 0 || !d.product) {
          var err = new Error('Produit inconnu');
          err.code = 'notfound';
          throw err;
        }
        var food = toFood(d.product);
        if (global.Store) {
          /* Des valeurs saisies à la main ne sont pas écrasées par une fiche
             qui, elle, n'en porte toujours aucune. */
          var prev = global.Store.state.foods[food.key];
          if (prev && prev.custom && !food.hasNutrition) {
            return { food: prev, cached: true };
          }
          global.Store.state.foods[food.key] = food;
          global.Store.save();
        }
        return { food: food, cached: false };
      })
      .catch(function (e) {
        if (cached) return { food: cached, cached: true };
        if (e.code === 'notfound') throw e;
        var err = new Error(navigator.onLine === false ? 'Hors connexion' : 'Service indisponible');
        err.code = navigator.onLine === false ? 'offline' : 'error';
        throw err;
      });
  }

  /* -------------------------------------------------------- Recherche
     Deux moteurs : le moteur de recherche dédié d'OpenFoodFacts, rapide et
     stable, puis l'ancien script CGI en secours. Le premier renvoie des
     fiches allégées : la fiche complète, avec les micronutriments estimés,
     est récupérée par code-barres au moment où un produit est choisi.      */

  var SEARCH_BASE = 'https://search.openfoodfacts.org';
  var COUNTRY = 'en:france';
  var lastSearchAt = 0;
  var MIN_GAP = 700;

  var SEARCH_FIELDS = [
    'code', 'product_name', 'product_name_fr', 'brands', 'quantity',
    'product_quantity_unit', 'serving_size', 'serving_quantity',
    'nutriscore_grade', 'nova_group', 'image_small_url', 'image_front_small_url',
    'categories_tags', 'nutriments'
  ].join(',');

  /** Texte libre, marque et pays se combinent dans une seule requête. */
  function buildQuery(text, brandKey, country) {
    var parts = [];
    if (text) parts.push(text);
    if (brandKey) parts.push('brands:"' + String(brandKey).replace(/"/g, '') + '"');
    if (country) parts.push('countries:"' + country + '"');
    return parts.join(' ');
  }

  function searchUrl(q, pageSize) {
    var p = {
      q: q, page_size: pageSize || 24, sort_by: '-popularity_key',
      facets: 'brands', fields: SEARCH_FIELDS
    };
    return SEARCH_BASE + '/search?' + Object.keys(p).map(function (k) {
      return encodeURIComponent(k) + '=' + encodeURIComponent(p[k]);
    }).join('&');
  }

  function mapResults(products) {
    return (products || [])
      .filter(function (p) { return p.code && (p.product_name_fr || p.product_name); })
      .map(toFood)
      /* Les produits dont la fiche ne porte aucune valeur restent listés : la
         fiche complète, récupérée au moment du choix, en contient parfois.
         Ils sont simplement affichés sans calories et placés en fin de liste. */
      .sort(function (a, b) { return (b.hasNutrition ? 1 : 0) - (a.hasNutrition ? 1 : 0); });
  }

  /** Marques présentes dans les résultats, pour proposer un filtre. */
  function mapBrands(d) {
    var items = (d && d.facets && d.facets.brands && d.facets.brands.items) || [];
    var seen = {};
    return items
      .filter(function (i) { return i.key && i.count > 0; })
      .map(function (i) {
        return { key: i.key, label: brandOf([i.name || i.key]), count: i.count };
      })
      .filter(function (b) {
        var f = b.label.toLowerCase();
        if (f.length < 2 || seen[f]) return false;
        seen[f] = 1;
        return true;
      });
  }

  /**
   * Recherche de produits.
   * @param query     texte libre ; facultatif si une marque est choisie
   * @param pageSize  nombre de fiches demandées
   * @param brandKey  clé de marque OpenFoodFacts, ex. « xx:danone »
   * @returns Promise<{items, brands}> — rejette avec code 'offline' | 'error'
   */
  function searchProducts(query, pageSize, brandKey) {
    query = (query || '').trim();
    if (query.length < 2 && !brandKey) return Promise.resolve({ items: [], brands: [] });

    var size = pageSize || 24;
    var wait = Math.max(0, MIN_GAP - (Date.now() - lastSearchAt));

    function run(country) {
      return fetchJSON(searchUrl(buildQuery(query, brandKey, country), size), 12000)
        .then(function (d) {
          if (d && d.errors && d.errors.length) throw new Error('requête refusée');
          return { items: mapResults(d && d.hits), brands: mapBrands(d) };
        });
    }

    return new Promise(function (r) { setTimeout(r, wait); })
      .then(function () {
        lastSearchAt = Date.now();
        /* Les produits vendus en France d'abord : à requête égale, les
           résultats sont nettement plus pertinents. On élargit au monde
           entier quand la moisson est maigre. */
        return run(COUNTRY).then(function (res) {
          if (res.items.length >= 6) return res;
          return run(null).then(
            function (all) { return all.items.length > res.items.length ? all : res; },
            function () { return res; }
          );
        });
      })
      .catch(function () { return legacySearch(query, size, brandKey); })
      .catch(function () {
        var err = new Error(navigator.onLine === false ? 'Hors connexion' : 'Recherche indisponible');
        err.code = navigator.onLine === false ? 'offline' : 'error';
        throw err;
      });
  }

  /* Ancien moteur, gardé en secours : il renvoie par moments une erreur 503,
     on lui laisse donc un second essai avant d'abandonner. */
  function legacySearch(query, size, brandKey) {
    var params = {
      search_terms: query, search_simple: 1, action: 'process', json: 1,
      page_size: size, sort_by: 'popularity_key', fields: PRODUCT_FIELDS
    };
    if (brandKey) {
      params.tagtype_0 = 'brands';
      params.tag_contains_0 = 'contains';
      params.tag_0 = String(brandKey).replace(/^[a-z]{2}:/, '');
    }
    var u = url('/cgi/search.pl', params);
    return fetchJSON(u, 15000)
      .catch(function () {
        return new Promise(function (r) { setTimeout(r, 1800); })
          .then(function () { return fetchJSON(u, 15000); });
      })
      .then(function (d) { return { items: mapResults(d && d.products), brands: [] }; });
  }

  /** Vérifie la clé de contrôle d'un code EAN-13 / EAN-8 / UPC-A. */
  function validBarcode(code) {
    code = String(code).replace(/\D/g, '');
    if (![8, 12, 13, 14].includes(code.length)) return false;
    var sum = 0, digits = code.split('').map(Number);
    var check = digits.pop();
    digits.reverse().forEach(function (d, i) { sum += d * (i % 2 === 0 ? 3 : 1); });
    return (10 - (sum % 10)) % 10 === check;
  }

  global.OFF = {
    getProduct: getProduct,
    searchProducts: searchProducts,
    toFood: toFood,
    validBarcode: validBarcode,
    productUrl: function (code) { return BASE + '/produit/' + code; }
  };
})(window);
