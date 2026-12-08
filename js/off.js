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
    'quantity', 'serving_size', 'serving_quantity', 'nutriscore_grade',
    'nova_group', 'ecoscore_grade', 'image_small_url', 'image_front_small_url',
    'categories_tags', 'nutriments', 'allergens_tags', 'ingredients_text_fr'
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
    return String(first).replace(/^[a-z]{2}:/, '').trim();
  }

  function num(v) {
    var n = typeof v === 'string' ? parseFloat(v.replace(',', '.')) : v;
    return (typeof n === 'number' && isFinite(n)) ? n : null;
  }

  /** Énergie en kcal pour 100 g, en retombant sur les kilojoules si besoin. */
  function kcalOf(n) {
    var v = num(n['energy-kcal_100g']);
    if (v != null) return v;
    v = num(n['energy-kj_100g']);
    if (v != null) return Math.round(v / 4.184);
    v = num(n.energy_100g);
    if (v != null) return Math.round(v / 4.184);
    return 0;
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

    per['energy-kcal'] = kcalOf(n);

    MACRO_KEYS.forEach(function (k) {
      var v = num(n[k + '_100g']);
      if (v == null) { v = num(est[k + '_100g']); if (v != null) estimatedUsed = true; }
      if (v != null) per[k] = v;
    });
    if (per.salt == null && per.sodium != null) per.salt = per.sodium * 2.5;
    if (per.sodium == null && per.salt != null) per.sodium = per.salt / 2.5;

    MICRO_KEYS.forEach(function (k) {
      var v = num(n[k + '_100g']);
      if (v == null) { v = num(est[k + '_100g']); if (v != null) estimatedUsed = true; }
      if (v != null) per[k] = v;
    });

    var epa = per['eicosapentaenoic-acid'], dha = per['docosahexaenoic-acid'];
    if (epa != null || dha != null) per['@epa+dha'] = (epa || 0) + (dha || 0);

    var name = p.product_name_fr || p.product_name || p.generic_name_fr || ('Produit ' + p.code);
    var servingG = num(p.serving_quantity);
    if (servingG == null && p.serving_size) {
      /* `serving_quantity` est souvent absent : on relit « 15 g », « 25 ml »… */
      var ms = String(p.serving_size).toLowerCase().replace(',', '.').match(/([\d.]+)\s*(g|ml|cl)\b/);
      if (ms) servingG = parseFloat(ms[1]) * ({ g: 1, ml: 1, cl: 10 }[ms[2]]);
    }
    var portions = [];
    if (servingG && servingG > 0 && servingG < 2000) {
      portions.push({ label: '1 portion' + (p.serving_size ? ' (' + p.serving_size + ')' : ''), g: servingG });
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

    var isDrink = (p.categories_tags || []).some(function (t) {
      return /beverage|boisson|drink|water|juice|soda/.test(t);
    });

    return {
      key: 'off:' + p.code,
      source: 'off',
      barcode: p.code,
      name: name,
      brand: brandOf(p.brands),
      quantity: p.quantity || '',
      unit: isDrink ? 'ml' : 'g',
      per100: per,
      portions: portions,
      nutriscore: p.nutriscore_grade || null,
      nova: p.nova_group || null,
      image: p.image_front_small_url || p.image_small_url || null,
      microsEstimated: estimatedUsed,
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
  var lastSearchAt = 0;
  var MIN_GAP = 700;

  function searchUrl(query, pageSize) {
    var q = {
      q: query, page_size: pageSize || 24, sort_by: '-popularity_key',
      fields: 'code,product_name,product_name_fr,brands,quantity,serving_size,serving_quantity,' +
              'nutriscore_grade,nova_group,image_small_url,image_front_small_url,categories_tags,nutriments'
    };
    return SEARCH_BASE + '/search?' + Object.keys(q).map(function (k) {
      return encodeURIComponent(k) + '=' + encodeURIComponent(q[k]);
    }).join('&');
  }

  function mapResults(products) {
    return (products || [])
      .filter(function (p) { return p.code && (p.product_name_fr || p.product_name); })
      .map(toFood)
      .filter(function (f) { return f.per100['energy-kcal'] > 0 || f.per100.proteins > 0; });
  }

  function searchProducts(query, pageSize) {
    query = (query || '').trim();
    if (query.length < 2) return Promise.resolve([]);

    var wait = Math.max(0, MIN_GAP - (Date.now() - lastSearchAt));
    return new Promise(function (r) { setTimeout(r, wait); })
      .then(function () {
        lastSearchAt = Date.now();
        return fetchJSON(searchUrl(query, pageSize), 12000).then(function (d) {
          return mapResults(d && d.hits);
        });
      })
      .catch(function () {
        /* Repli sur l'ancien moteur, qui renvoie par moments une erreur 503 :
           on lui laisse un second essai avant d'abandonner. */
        var legacy = url('/cgi/search.pl', {
          search_terms: query, search_simple: 1, action: 'process', json: 1,
          page_size: pageSize || 24, sort_by: 'popularity_key', fields: PRODUCT_FIELDS
        });
        return fetchJSON(legacy, 15000)
          .catch(function () {
            return new Promise(function (r) { setTimeout(r, 1800); })
              .then(function () { return fetchJSON(legacy, 15000); });
          })
          .then(function (d) { return mapResults(d && d.products); });
      })
      .catch(function () {
        var err = new Error(navigator.onLine === false ? 'Hors connexion' : 'Recherche indisponible');
        err.code = navigator.onLine === false ? 'offline' : 'error';
        throw err;
      });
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
