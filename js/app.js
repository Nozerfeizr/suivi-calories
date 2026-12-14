/* app.js — écrans, navigation et interactions. */
(function (global) {
  'use strict';

  var S = global.Store, N = global.Nutrition, U = global.UI, FB = global.FoodBase;
  var el = U.el, fmt = U.fmt, fmtInt = U.fmtInt;

  var MACROS = [
    { id: 'proteins',      key: 'protein', label: 'Protéines', fill: 'var(--s1)', kcalPerG: 4 },
    { id: 'carbohydrates', key: 'carbs',   label: 'Glucides',  fill: 'var(--s2)', kcalPerG: 4 },
    { id: 'fat',           key: 'fat',     label: 'Lipides',   fill: 'var(--s3)', kcalPerG: 9 }
  ];

  var view = { tab: 'home', date: null, chartRange: 90, chartTable: false };

  /* ==================================================================== */
  /*  ACCUEIL                                                             */
  /* ==================================================================== */

  function renderHome() {
    var host = document.getElementById('screen-home');
    U.clear(host);
    var date = S.iso();
    var t = S.targets();
    var tot = S.dayTotals(date);
    var kcal = tot['energy-kcal'] || 0;
    var remaining = t.kcal - kcal;
    var ratio = t.kcal > 0 ? kcal / t.kcal : 0;

    /* ---- Carte énergie : un chiffre héros, une jauge, la répartition ---- */
    var heroClass = 'hero' + (remaining < 0 ? ' over' : '');
    var hero = el('div', { class: heroClass }, [
      el('p', { class: 'value' }, [
        document.createTextNode(fmtInt(Math.abs(Math.round(remaining)))),
        el('span', { class: 'unit', text: 'kcal' })
      ]),
      el('div', { class: 'label', text: remaining >= 0 ? 'restantes aujourd’hui' : 'au-dessus de l’objectif' })
    ]);

    var meterFill = 'var(--s1)';
    if (ratio > 1.1) meterFill = 'var(--critical)';
    else if (ratio > 1.0) meterFill = 'var(--warning)';

    var energyMeter = U.meter(Math.min(100, ratio * 100), meterFill, ratio > 1 ? ratio : null);
    var energyLine = el('div', { class: 'meter-row', style: 'margin-top:14px' }, [
      el('div', { class: 'name', text: 'Énergie' }),
      el('span', { class: 'figure' }, [el('b', { text: fmtInt(kcal) }), ' / ' + fmtInt(t.kcal) + ' kcal']),
      energyMeter
    ]);

    var parts = MACROS.map(function (m) {
      return { name: m.label, value: (tot[m.id] || 0) * m.kcalPerG, fill: m.fill };
    });

    var macroRows = MACROS.map(function (m) {
      return U.meterRow({ name: m.label, value: tot[m.id] || 0, target: t[m.key],
                          unit: 'g', fill: m.fill, kind: 'target', swatch: true, digits: 0 });
    });
    macroRows.push(U.meterRow({ name: 'Fibres', value: tot.fiber || 0, target: t.fiber,
                                unit: 'g', fill: 'var(--ink-2)', kind: 'target', digits: 0 }));

    var card = el('div', { class: 'card' }, [
      hero,
      energyLine,
      U.segBar(parts),
      el('div', { class: 'meter-list', style: 'margin-top:16px' }, macroRows),
      el('button', { class: 'btn grow', style: 'margin-top:16px;width:100%',
        onclick: function () { openRecap(date); } }, ['Récapitulatif détaillé  ›'])
    ]);
    host.appendChild(card);

    /* ------------------------------- Poids : tendance et projection ---- */
    host.appendChild(buildWeightCard(t));

    /* ----------------------------------------------- Hydratation ------- */
    host.appendChild(buildWaterCard(t, date));

    /* ----------------------------------------------- Objectif ---------- */
    host.appendChild(buildGoalCard(t));
  }

  function buildWeightCard(t) {
    var all = S.weightSeries();
    var avgAll = S.weightMovingAverage(7);
    var cutoff = S.dayNumber(S.iso()) - view.chartRange;
    var raw = view.chartRange ? all.filter(function (p) { return p.x >= cutoff; }) : all;
    var avg = view.chartRange ? avgAll.filter(function (p) { return p.x >= cutoff; }) : avgAll;

    var head = el('div', { class: 'card-head' }, [
      el('h2', { text: 'Poids' }), el('div', { class: 'spacer' }),
      el('button', { class: 'link', text: view.chartTable ? 'Graphique' : 'Tableau',
        onclick: function () { view.chartTable = !view.chartTable; render(); } })
    ]);

    var card = el('div', { class: 'card' }, [head]);

    var last = all.length ? all[all.length - 1] : null;
    var lastAvg = avgAll.length ? avgAll[avgAll.length - 1].kg : null;

    /* Variation lue sur la moyenne glissante, pas sur deux pesées isolées. */
    function deltaOver(days) {
      if (avgAll.length < 2) return null;
      var target = S.dayNumber(S.iso()) - days;
      var ref = null;
      for (var i = 0; i < avgAll.length; i++) if (avgAll[i].x <= target) ref = avgAll[i];
      if (!ref) ref = avgAll[0];
      if (avgAll[avgAll.length - 1].x - ref.x < Math.min(5, days / 2)) return null;
      return avgAll[avgAll.length - 1].kg - ref.kg;
    }
    var d7 = deltaOver(7), d30 = deltaOver(30);

    card.appendChild(el('div', { class: 'stat-grid', style: 'margin-bottom:14px' }, [
      el('div', { class: 'stat' }, [
        el('div', { class: 'l', text: 'Poids actuel' }),
        el('div', { class: 'v' }, [document.createTextNode(last ? fmt(last.kg, 1) : '—'), el('small', { text: ' kg' })])
      ]),
      el('div', { class: 'stat' }, [
        el('div', { class: 'l', text: 'Tendance 7 jours' }),
        el('div', { class: 'v', style: d7 != null ? '' : '' }, [
          document.createTextNode(d7 == null ? '—' : (d7 > 0 ? '+' : '') + fmt(d7, 1)),
          el('small', { text: d7 == null ? '' : ' kg' })
        ])
      ])
    ]));

    if (view.chartTable) {
      card.appendChild(U.weightTable({ raw: raw, avg: avg }));
    } else {
      var ranges = [[30, '1 mois'], [90, '3 mois'], [365, '1 an'], [0, 'Tout']];
      var chips = el('div', { class: 'chips', style: 'margin-bottom:12px' },
        ranges.map(function (r) {
          return el('button', { class: 'chip', 'aria-pressed': view.chartRange === r[0] ? 'true' : 'false',
            onclick: function () { view.chartRange = r[0]; render(); } }, [r[1]]);
        }));
      card.appendChild(chips);
      var wrap = el('div', { class: 'chart-wrap' });
      card.appendChild(wrap);
      /* Le graphique a besoin de sa largeur réelle : on le dessine après insertion. */
      setTimeout(function () {
        U.weightChart(wrap, { raw: raw, avg: avg }, { targetWeight: S.state.profile.targetWeightKg });
      }, 0);
    }

    if (d30 != null) {
      card.appendChild(el('div', { class: 'empty-hint',
        text: 'Sur 30 jours : ' + (d30 > 0 ? '+' : '') + fmt(d30, 1) + ' kg' }));
    }

    var proj = N.projection(S.state.profile, t);
    if (proj && proj.days) {
      card.appendChild(el('div', { class: 'callout', style: 'margin-top:12px' }, [
        el('span', { class: 'ic', text: '🎯' }),
        el('div', {}, [
          document.createTextNode('À ce rythme (' + (proj.weeklyKg > 0 ? '+' : '') + fmt(proj.weeklyKg, 2) +
            ' kg/semaine), tu atteins '),
          el('b', { text: fmt(S.state.profile.targetWeightKg, 1) + ' kg' }),
          document.createTextNode(' vers le ' + U.fmtDateShort(S.iso(proj.date)) + ' ' + proj.date.getFullYear() +
            ', soit dans ' + Math.round(proj.days / 7) + ' semaines.')
        ])
      ]));
    }

    card.appendChild(el('button', { class: 'btn grow', style: 'width:100%;margin-top:12px',
      onclick: openWeightSheet }, ['＋  Enregistrer une pesée']));
    return card;
  }

  function buildWaterCard(t, date) {
    var day = S.getDay(date);
    var glassMl = 250;
    var goal = Math.round(t.waterMl / glassMl);
    var cur = Math.round((day.water || 0) / glassMl);
    var row = el('div', { class: 'water-row' });
    for (var i = 0; i < Math.max(goal, cur); i++) {
      (function (idx) {
        row.appendChild(el('button', { class: 'water-glass' + (idx < cur ? ' on' : ''),
          'aria-label': 'Verre ' + (idx + 1),
          onclick: function () {
            var d = S.getDay(date, true);
            d.water = (idx + 1 === cur) ? idx * glassMl : (idx + 1) * glassMl;
            S.save(); U.haptic(12); render();
          } }));
      })(i);
    }
    return el('div', { class: 'card tight' }, [
      el('div', { class: 'card-head' }, [
        el('h2', { text: 'Hydratation' }), el('div', { class: 'spacer' }),
        el('span', { class: 'figure', style: 'font-size:13px;color:var(--ink-2)',
          text: (cur * glassMl / 1000).toFixed(2).replace('.', ',') + ' / ' + (t.waterMl / 1000).toFixed(1).replace('.', ',') + ' L' })
      ]),
      row
    ]);
  }

  function buildGoalCard(t) {
    var p = S.state.profile;
    var goalLabel = N.GOALS.filter(function (g) { return g.id === p.goal; })[0];
    var obs = S.observedTdee(28);

    var items = [
      el('div', { class: 'stat' }, [el('div', { class: 'l', text: 'Métabolisme de base' }),
        el('div', { class: 'v' }, [document.createTextNode(fmtInt(t.bmr)), el('small', { text: ' kcal' })])]),
      el('div', { class: 'stat' }, [el('div', { class: 'l', text: 'Dépense estimée' }),
        el('div', { class: 'v' }, [document.createTextNode(fmtInt(t.tdee)), el('small', { text: ' kcal' })])]),
      el('div', { class: 'stat' }, [el('div', { class: 'l', text: 'Objectif quotidien' }),
        el('div', { class: 'v' }, [document.createTextNode(fmtInt(t.kcal)), el('small', { text: ' kcal' })])]),
      el('div', { class: 'stat' }, [el('div', { class: 'l', text: 'Écart' }),
        el('div', { class: 'v' }, [document.createTextNode(U.fmtSigned(t.deltaKcal)), el('small', { text: ' kcal' })])])
    ];

    var card = el('div', { class: 'card' }, [
      el('div', { class: 'card-head' }, [
        el('h2', { text: 'Objectif — ' + (goalLabel ? goalLabel.label : '') }),
        el('div', { class: 'spacer' }),
        el('button', { class: 'link', text: 'Modifier', onclick: function () { switchTab('profile'); } })
      ]),
      el('div', { class: 'stat-grid' }, items)
    ]);

    if (t.capped || t.floored) {
      card.appendChild(el('div', { class: 'callout', style: 'margin-top:12px' }, [
        el('span', { class: 'ic', text: 'ℹ️' }),
        el('div', { text: t.floored
          ? 'Le rythme demandé descendait sous un apport raisonnable : l’objectif a été relevé à 1,1 × ton métabolisme de base.'
          : 'Le rythme demandé a été plafonné pour rester dans une zone tenable (25 % d’écart maximum).' })
      ]));
    }

    if (obs) {
      var diff = obs.tdee - t.tdee;
      /* Un écart énorme vient presque toujours de journées oubliées ou
         sous-déclarées, pas d'un métabolisme hors norme : le dire. */
      var suspect = Math.abs(diff) > t.tdee * 0.35;
      var conf = { high: 'données solides', medium: 'données correctes', low: 'peu de données' }[obs.confidence];
      card.appendChild(el('div', { class: 'callout', style: 'margin-top:12px' }, [
        el('span', { class: 'ic', text: '📈' }),
        el('div', {}, [
          document.createTextNode('Mesurée sur tes ' + obs.days + ' derniers jours enregistrés (' + conf + '), ta dépense réelle ressort à '),
          el('b', { text: fmtInt(obs.tdee) + ' kcal' }),
          document.createTextNode(' (' + U.fmtSigned(diff) + ' par rapport à l’estimation). '),
          suspect ? el('div', { style: 'margin:6px 0' }, [
            el('b', { text: 'Écart inhabituel : ' }),
            document.createTextNode('il vient le plus souvent de journées non enregistrées ou de quantités sous-estimées. Vérifie ton journal avant de t’y fier.')
          ]) : null,
          el('button', { class: 'link', style: 'padding:0;font-size:13px',
            text: p.useObservedTdee ? 'Revenir à l’estimation' : 'Utiliser cette valeur',
            onclick: function () {
              p.useObservedTdee = !p.useObservedTdee; S.save();
              U.toast(p.useObservedTdee ? 'Objectifs recalés sur ta dépense réelle' : 'Retour à l’estimation théorique');
              render();
            } })
        ])
      ]));
    }
    return card;
  }

  /* ==================================================================== */
  /*  RÉCAPITULATIF DÉTAILLÉ                                              */
  /* ==================================================================== */

  function openRecap(dateArg) {
    var date = (typeof dateArg === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateArg)) ? dateArg : S.iso();
    U.openSheet({
      title: 'Récapitulatif — ' + (U.relativeDay(date) || U.fmtDateLong(date)),
      build: function (sh) {
        var t = S.targets();
        var tot = S.dayTotals(date);
        var body = sh.body;

        if (!S.dayEntries(date).length) {
          body.appendChild(el('div', { class: 'callout' }, [
            el('span', { class: 'ic', text: '🍽️' }),
            el('div', { text: 'Aucun aliment enregistré pour cette journée. Ajoute un repas dans le Journal pour voir le détail des macronutriments et des micronutriments.' })
          ]));
          return;
        }

        body.appendChild(el('div', { class: 'card' }, [
          el('div', { class: 'meter-list' }, [
            U.meterRow({ name: 'Énergie', value: tot['energy-kcal'] || 0, target: t.kcal,
                         unit: 'kcal', fill: 'var(--ink-2)', kind: 'target', digits: 0 })
          ].concat(MACROS.map(function (m) {
            return U.meterRow({ name: m.label, value: tot[m.id] || 0, target: t[m.key], unit: 'g',
                                fill: m.fill, kind: 'target', swatch: true, digits: 0 });
          })).concat([
            (function () {
              var cov = S.nutrientCoverage(date, 'fiber');
              return U.meterRow({ name: 'Fibres', value: tot.fiber || 0, target: t.fiber, unit: 'g',
                fill: 'var(--ink-2)', kind: 'target', digits: 0,
                note: (cov != null && cov < 0.9)
                  ? 'données : ' + Math.round(cov * 100) + ' % des calories du jour' : null });
            })()
          ]))
        ]));

        /* Part de chaque macronutriment dans les calories du jour. */
        var kc = tot['energy-kcal'] || 0;
        if (kc > 0) {
          var shares = MACROS.map(function (m) {
            return m.label + ' ' + Math.round((tot[m.id] || 0) * m.kcalPerG / kc * 100) + ' %';
          }).join(' · ');
          body.appendChild(el('div', { class: 'empty-hint', style: 'margin:-6px 0 14px',
            text: 'Répartition énergétique : ' + shares }));
        }

        ['vitamins', 'minerals', 'lipids', 'other'].forEach(function (g) {
          var rows = N.MICROS.filter(function (m) { return m.group === g; }).map(function (m) {
            var grams = tot[m.off] || 0;
            if (m.off === '@epa+dha') {
              grams = tot['@epa+dha'] || ((tot['eicosapentaenoic-acid'] || 0) + (tot['docosahexaenoic-acid'] || 0));
            }
            var f = N.unitFactor(m.unit);
            var value = grams * f;
            var target = t.micros[m.id];
            var digits = (m.unit === 'µg') ? 0 : (target != null && target < 5 ? 2 : 1);
            var cov = S.nutrientCoverage(date, m.off);
            var note = null, unavailable = false;
            if (cov != null && cov < 0.02) {
              unavailable = true;
              note = 'aucun aliment du jour ne porte cette donnée';
            } else if (cov != null && cov < 0.9) {
              note = 'données : ' + Math.round(cov * 100) + ' % des calories du jour';
            }
            return U.meterRow({
              name: m.label, value: value, target: m.kind === 'info' ? null : target,
              unit: m.unit, fill: m.kind === 'limit' ? 'var(--ink-2)' : 'var(--s1)',
              kind: m.kind, digits: digits, note: note, unavailable: unavailable
            });
          });
          var card = el('div', { class: 'card' }, [
            el('div', { class: 'group-title', text: N.GROUP_LABELS[g] })
          ]);
          if (g === 'vitamins') {
            card.appendChild(el('div', { class: 'empty-hint', style: 'margin:-4px 0 14px' },
              ['La mention « données : n % » indique la part de tes calories du jour pour laquelle ce nutriment est renseigné. En dessous de 100 %, ton apport réel est plus élevé que le chiffre affiché.']));
          }
          card.appendChild(el('div', { class: 'meter-list' }, rows));
          body.appendChild(card);
        });

        var estimated = S.dayHasEstimated(date);
        body.appendChild(el('div', { class: 'callout' }, [
          el('span', { class: 'ic', text: 'ℹ️' }),
          el('div', {}, [
            el('b', { text: 'D’où viennent ces chiffres ? ' }),
            document.createTextNode(
              'Les macronutriments des produits scannés proviennent de l’étiquette déclarée. ' +
              'Les micronutriments sont rarement imprimés sur les emballages : ils sont alors ' +
              'reconstitués à partir de la liste d’ingrédients' +
              (estimated ? ', ce qui est le cas pour au moins un aliment de cette journée' : '') +
              '. Les aliments de la base intégrée suivent les tables de composition de référence. ' +
              'Les références journalières sont celles de l’ANSES et de l’EFSA pour un adulte, ' +
              'ajustées à ton sexe et à ton âge. À lire comme des ordres de grandeur, pas comme une analyse de laboratoire.')
          ])
        ]));
      }
    });
  }

  /* ==================================================================== */
  /*  JOURNAL                                                             */
  /* ==================================================================== */

  function renderDiary() {
    var host = document.getElementById('screen-diary');
    U.clear(host);
    var date = view.date || S.iso();
    var t = S.targets();
    var tot = S.dayTotals(date);

    var rel = U.relativeDay(date);
    var dateBar = el('div', { class: 'date-bar' }, [
      el('button', { class: 'nav', 'aria-label': 'Jour précédent', text: '‹',
        onclick: function () { view.date = S.shiftDate(date, -1); render(); } }),
      el('div', { class: 'cur' }, [
        el('button', { onclick: function () { pickDate(date); } }, [
          el('div', { class: 'd1', text: rel || U.fmtDateLong(date) }),
          el('div', { class: 'd2', text: rel ? U.fmtDateLong(date) : S.parseISO(date).getFullYear() + '' })
        ])
      ]),
      el('button', { class: 'nav', 'aria-label': 'Jour suivant', text: '›',
        onclick: function () { view.date = S.shiftDate(date, 1); render(); } })
    ]);
    host.appendChild(dateBar);

    if (date !== S.iso()) {
      host.appendChild(el('button', { class: 'btn sm', style: 'margin:-4px 0 12px',
        onclick: function () { view.date = S.iso(); render(); } }, ['Revenir à aujourd’hui']));
    }

    /* Bandeau de synthèse du jour consulté. */
    var kcal = tot['energy-kcal'] || 0;
    var ratio = t.kcal > 0 ? kcal / t.kcal : 0;
    var sum = el('div', { class: 'card tight' }, [
      el('div', { class: 'meter-row' }, [
        el('div', { class: 'name', text: 'Énergie du jour' }),
        el('span', { class: 'figure' }, [el('b', { text: fmtInt(kcal) }), ' / ' + fmtInt(t.kcal) + ' kcal']),
        U.meter(Math.min(100, ratio * 100), ratio > 1.1 ? 'var(--critical)' : ratio > 1 ? 'var(--warning)' : 'var(--s1)',
                ratio > 1 ? ratio : null)
      ]),
      U.segBar(MACROS.map(function (m) {
        return { name: m.label, value: (tot[m.id] || 0) * m.kcalPerG, fill: m.fill };
      })),
      el('div', { class: 'legend' }, MACROS.map(function (m) {
        return U.legendItem(m.label + ' ' + Math.round(tot[m.id] || 0) + ' g', m.fill, 'dot');
      }))
    ]);
    sum.addEventListener('click', function () { openRecap(date); });
    host.appendChild(sum);

    S.MEALS.forEach(function (meal) {
      host.appendChild(buildMealCard(date, meal));
    });

    host.appendChild(el('div', { class: 'add-row', style: 'margin-top:4px' }, [
      el('button', { class: 'btn grow', onclick: function () { openCopyDay(date); } }, ['📋  Copier la journée']),
      el('button', { class: 'btn grow', onclick: function () { openDayNote(date); } }, ['📝  Note'])
    ]));
  }

  function buildMealCard(date, meal) {
    var entries = S.getDay(date).meals[meal.id] || [];
    var mt = S.mealTotals(date, meal.id);

    var card = el('div', { class: 'card meal' }, [
      el('div', { class: 'meal-head' }, [
        el('span', { text: meal.icon, style: 'font-size:17px' }),
        el('span', { class: 't', text: meal.label }),
        el('span', { class: 'kc', text: fmtInt(mt['energy-kcal'] || 0) + ' kcal' }),
        el('button', { class: 'more', 'aria-label': 'Options du repas', text: '⋯',
          onclick: function () { openMealMenu(date, meal); } })
      ])
    ]);

    if (!entries.length) {
      card.appendChild(el('div', { class: 'empty-hint', text: 'Rien pour l’instant.' }));
    } else {
      entries.forEach(function (e) {
        var f = S.getFood(e.k);
        var name = f ? f.name : 'Aliment supprimé';
        var per = f ? (f.per100 || {}) : {};
        var kc = (per['energy-kcal'] || 0) * e.q / 100;
        var unit = (f && f.unit === 'ml') ? 'ml' : 'g';
        /* Si l'étiquette de portion contient déjà le poids, ne pas le répéter. */
        var qtyTxt = fmt(e.q, 0) + ' ' + unit;
        var sub = (e.p && e.p.indexOf(String(Math.round(e.q))) >= 0) ? e.p
                : (e.p ? e.p + ' · ' + qtyTxt : qtyTxt);
        if (f && f.brand) sub += ' · ' + f.brand;
        var row = el('button', { class: 'entry', onclick: function () { openFoodDetail(f, { date: date, mealId: meal.id, entry: e }); } }, [
          f && f.image ? el('img', { class: 'thumb', src: f.image, alt: '', loading: 'lazy',
            onerror: function (ev) { ev.target.style.display = 'none'; } }) : null,
          el('div', { class: 'info' }, [
            el('div', { class: 'nm', text: name }),
            el('div', { class: 'sub', text: sub })
          ]),
          el('span', { class: 'kc' }, [document.createTextNode(fmtInt(kc)), el('small', { text: 'kcal' })])
        ]);
        card.appendChild(row);
      });
    }

    card.appendChild(el('div', { class: 'add-row' }, [
      el('button', { class: 'btn primary grow', onclick: function () { openFoodPicker(date, meal.id); } },
        ['＋  Ajouter']),
      el('button', { class: 'btn', 'aria-label': 'Scanner un code-barres',
        onclick: function () { openScanner(date, meal.id); } }, ['⌁ Scanner'])
    ]));
    return card;
  }

  function openMealMenu(date, meal) {
    U.openSheet({
      title: meal.label,
      build: function (sh) {
        var actions = [
          ['📥  Copier vers un autre jour / repas', function () { sh.close(); openCopyMeal(date, meal.id); }],
          ['⭐  Enregistrer comme repas type', function () { sh.close(); saveTemplatePrompt(date, meal.id); }],
          ['📚  Insérer un repas enregistré', function () { sh.close(); openTemplates(date, meal.id); }],
          ['🗑️  Vider ce repas', function () {
            if (confirmDialog('Vider « ' + meal.label + ' » ?')) { S.clearMeal(date, meal.id); sh.close(); render(); }
          }]
        ];
        actions.forEach(function (a) {
          sh.body.appendChild(el('button', { class: 'btn grow', style: 'width:100%;margin-bottom:10px;justify-content:flex-start',
            onclick: a[1] }, [a[0]]));
        });
      }
    });
  }

  function confirmDialog(msg) { return global.confirm(msg); }

  function saveTemplatePrompt(date, mealId) {
    var entries = S.getDay(date).meals[mealId] || [];
    if (!entries.length) { U.toast('Ce repas est vide.'); return; }
    U.openSheet({
      title: 'Enregistrer ce repas',
      build: function (sh) {
        var input = el('input', { class: 'input', placeholder: 'Ex. Petit-déj protéiné', value: '' });
        sh.body.appendChild(el('div', { class: 'field' }, [
          el('label', { text: 'Nom du repas type' }), input,
          el('div', { class: 'hint', text: entries.length + ' aliment(s) seront enregistrés avec leurs quantités.' })
        ]));
        sh.body.appendChild(el('button', { class: 'btn primary grow', style: 'width:100%',
          onclick: function () {
            var name = input.value.trim();
            if (!name) { U.toast('Donne-lui un nom.'); return; }
            S.saveMealTemplate(name, date, mealId);
            sh.close(); U.toast('Repas type enregistré'); render();
          } }, ['Enregistrer']));
        setTimeout(function () { input.focus(); }, 300);
      }
    });
  }

  function openTemplates(date, mealId) {
    U.openSheet({
      title: 'Repas enregistrés',
      build: function (sh) {
        var list = S.state.savedMeals;
        if (!list.length) {
          sh.body.appendChild(el('div', { class: 'empty-hint',
            text: 'Aucun repas type pour l’instant. Compose un repas, puis « ⋯ → Enregistrer comme repas type ».' }));
          return;
        }
        list.forEach(function (tpl) {
          var kc = S.sumEntries(tpl.items)['energy-kcal'] || 0;
          sh.body.appendChild(el('div', { class: 'result' }, [
            el('button', { class: 'info', style: 'text-align:left;background:none',
              onclick: function () {
                S.applyMealTemplate(tpl.id, date, mealId);
                sh.close(); U.toast('« ' + tpl.name +' » ajouté'); render();
              } }, [
              el('div', { class: 'nm', text: tpl.name }),
              el('div', { class: 'sub', text: tpl.items.length + ' aliments · ' + fmtInt(kc) + ' kcal' })
            ]),
            el('button', { class: 'fav', text: '🗑️', 'aria-label': 'Supprimer',
              onclick: function (ev) {
                ev.stopPropagation();
                S.deleteMealTemplate(tpl.id); sh.close(); openTemplates(date, mealId);
              } })
          ]));
        });
      }
    });
  }

  function openCopyMeal(date, mealId) {
    U.openSheet({
      title: 'Copier ce repas',
      build: function (sh) {
        var targetDate = date, targetMeal = mealId, mode = 'append';

        var dateInput = el('input', { class: 'input', type: 'date', value: date,
          onchange: function () { targetDate = dateInput.value || date; } });
        sh.body.appendChild(el('div', { class: 'field' }, [el('label', { text: 'Vers quel jour ?' }), dateInput]));

        var quick = el('div', { class: 'chips', style: 'margin:-6px 0 14px' }, [
          ['Demain', 1], ['Hier', -1], ['Dans 7 jours', 7]
        ].map(function (q) {
          return el('button', { class: 'chip', onclick: function () {
            targetDate = S.shiftDate(date, q[1]); dateInput.value = targetDate;
          } }, [q[0]]);
        }));
        sh.body.appendChild(quick);

        var mealSel = el('select', { class: 'input', onchange: function () { targetMeal = mealSel.value; } },
          S.MEALS.map(function (m) {
            return el('option', { value: m.id, selected: m.id === mealId, text: m.label });
          }));
        sh.body.appendChild(el('div', { class: 'field' }, [el('label', { text: 'Vers quel repas ?' }), mealSel]));

        var seg = el('div', { class: 'seg-control' }, [
          el('button', { 'aria-pressed': 'true', text: 'Ajouter à l’existant' }),
          el('button', { 'aria-pressed': 'false', text: 'Remplacer' })
        ]);
        Array.prototype.forEach.call(seg.children, function (b, i) {
          b.addEventListener('click', function () {
            mode = i === 0 ? 'append' : 'replace';
            Array.prototype.forEach.call(seg.children, function (x, j) {
              x.setAttribute('aria-pressed', i === j ? 'true' : 'false');
            });
          });
        });
        sh.body.appendChild(el('div', { class: 'field' }, [el('label', { text: 'Mode' }), seg]));

        sh.body.appendChild(el('button', { class: 'btn primary grow', style: 'width:100%',
          onclick: function () {
            var n = S.copyMeal(date, mealId, targetDate, targetMeal, mode);
            sh.close();
            U.toast(n ? n + ' aliment(s) copiés' : 'Rien à copier');
            render();
          } }, ['Copier']));
      }
    });
  }

  function openCopyDay(date) {
    U.openSheet({
      title: 'Copier la journée',
      build: function (sh) {
        var targetDate = S.shiftDate(date, 1), mode = 'append';
        var dateInput = el('input', { class: 'input', type: 'date', value: targetDate,
          onchange: function () { targetDate = dateInput.value || targetDate; } });
        sh.body.appendChild(el('div', { class: 'field' }, [
          el('label', { text: 'Copier tous les repas du ' + U.fmtDateLong(date) + ' vers :' }), dateInput]));
        var seg = el('div', { class: 'seg-control' }, [
          el('button', { 'aria-pressed': 'true', text: 'Ajouter' }),
          el('button', { 'aria-pressed': 'false', text: 'Remplacer' })
        ]);
        Array.prototype.forEach.call(seg.children, function (b, i) {
          b.addEventListener('click', function () {
            mode = i === 0 ? 'append' : 'replace';
            Array.prototype.forEach.call(seg.children, function (x, j) { x.setAttribute('aria-pressed', i === j ? 'true' : 'false'); });
          });
        });
        sh.body.appendChild(el('div', { class: 'field' }, [el('label', { text: 'Mode' }), seg]));
        sh.body.appendChild(el('button', { class: 'btn primary grow', style: 'width:100%',
          onclick: function () {
            var n = S.copyDay(date, targetDate, mode);
            sh.close(); U.toast(n ? n + ' aliment(s) copiés' : 'Journée vide'); render();
          } }, ['Copier']));
      }
    });
  }

  function openDayNote(date) {
    U.openSheet({
      title: 'Note du ' + U.fmtDateLong(date),
      build: function (sh) {
        var day = S.getDay(date, true);
        var ta = el('textarea', { class: 'input', rows: 5, placeholder: 'Entraînement, sommeil, ressenti…' });
        ta.value = day.note || '';
        sh.body.appendChild(el('div', { class: 'field' }, [ta]));
        sh.body.appendChild(el('button', { class: 'btn primary grow', style: 'width:100%',
          onclick: function () { day.note = ta.value; S.save(); sh.close(); U.toast('Note enregistrée'); } }, ['Enregistrer']));
      }
    });
  }

  function pickDate(date) {
    U.openSheet({
      title: 'Aller à une date',
      build: function (sh) {
        var input = el('input', { class: 'input', type: 'date', value: date });
        sh.body.appendChild(el('div', { class: 'field' }, [input]));
        sh.body.appendChild(el('button', { class: 'btn primary grow', style: 'width:100%',
          onclick: function () { if (input.value) { view.date = input.value; } sh.close(); render(); } }, ['Afficher']));
      }
    });
  }

  /* ==================================================================== */
  /*  CHOIX D'UN ALIMENT                                                  */
  /* ==================================================================== */

  function openFoodPicker(date, mealId) {
    U.openSheet({
      title: 'Ajouter à ' + mealLabel(mealId),
      build: function (sh) {
        var tab = 'recent';
        var query = '';
        var offResults = null, offState = 'idle';
        var brandKey = null;   /* marque choisie, ex. « xx:danone » */
        var brandList = [];    /* marques présentes dans les résultats */

        var search = el('input', { class: 'input', type: 'search', placeholder: 'Aliment ou marque…',
          autocomplete: 'off', autocorrect: 'off' });
        var scanBtn = el('button', { class: 'btn', 'aria-label': 'Scanner',
          onclick: function () { sh.close(); openScanner(date, mealId); } }, ['⌁']);
        sh.body.appendChild(el('div', { class: 'search-bar' }, [search, scanBtn]));

        var tabs = [
          ['recent', 'Récents'], ['fav', 'Favoris'], ['base', 'Base d’aliments'],
          ['off', 'Produits'], ['mine', 'Mes aliments'], ['meals', 'Repas types']
        ];
        var tabBar = el('div', { class: 'tabs-inline' }, tabs.map(function (t) {
          return el('button', { 'aria-selected': t[0] === tab ? 'true' : 'false',
            onclick: function () { tab = t[0]; syncTabs(); draw(); } }, [t[1]]);
        }));
        sh.body.appendChild(tabBar);
        function syncTabs() {
          Array.prototype.forEach.call(tabBar.children, function (b, i) {
            b.setAttribute('aria-selected', tabs[i][0] === tab ? 'true' : 'false');
          });
        }

        var results = el('div');
        sh.body.appendChild(results);

        var timer = null;
        search.addEventListener('input', function () {
          query = search.value.trim();
          clearTimeout(timer);
          if (query.length >= 2 && tab !== 'off') { tab = 'base'; syncTabs(); }
          timer = setTimeout(function () {
            if (tab === 'off') runOffSearch();
            else draw();
          }, 220);
        });

        function runOffSearch() {
          if (query.length < 2 && !brandKey) {
            offResults = null; offState = 'idle'; brandList = []; draw(); return;
          }
          offState = 'loading'; draw();
          var q = query, b = brandKey;
          global.OFF.searchProducts(q, 25, b).then(function (res) {
            if (q !== query || b !== brandKey) return;
            offResults = res.items;
            /* La liste des marques vient de la recherche sans filtre : une fois
               une marque choisie, les facettes ne renvoient plus qu'elle. */
            if (!b || !brandList.length) brandList = res.brands;
            offState = 'ok'; draw();
          }).catch(function (e) {
            if (q !== query || b !== brandKey) return;
            offResults = null; offState = e.code === 'offline' ? 'offline' : 'error'; draw();
          });
        }

        /** Bandeau de marques, pour restreindre la recherche à l'une d'elles. */
        function brandChips() {
          var shown = brandList.slice(0, 12);  /* déjà classées par fréquence */
          if (brandKey && !shown.some(function (b) { return b.key === brandKey; })) {
            shown.unshift({ key: brandKey, label: brandKey.replace(/^[a-z]{2}:/, ''), count: 0 });
          }
          if (!shown.length) return null;
          var wrap = el('div', { class: 'chips row', style: 'margin:2px 0 12px' });
          if (brandKey) {
            wrap.appendChild(el('button', { class: 'chip', 'aria-pressed': 'false',
              onclick: function () { brandKey = null; runOffSearch(); } }, ['✕ Toutes']));
          }
          shown.forEach(function (b) {
            wrap.appendChild(el('button', { class: 'chip',
              'aria-pressed': b.key === brandKey ? 'true' : 'false',
              onclick: function () {
                brandKey = (b.key === brandKey) ? null : b.key;
                runOffSearch();
              } }, [b.label]));
          });
          return el('div', {}, [
            el('div', { class: 'empty-hint', style: 'text-align:left;margin:0 0 4px', text: 'Marque' }),
            wrap
          ]);
        }

        /* Les résultats de recherche sont allégés : on récupère la fiche
           complète (micronutriments compris) avant d'ouvrir le détail. */
        function pickFood(f) {
          if (f.source !== 'off' || !f.barcode) {
            openFoodDetail(f, { date: date, mealId: mealId, picker: sh });
            return;
          }
          U.toast('Chargement de la fiche…');
          global.OFF.getProduct(f.barcode)
            .then(function (r) { openFoodDetail(r.food, { date: date, mealId: mealId, picker: sh }); })
            .catch(function () { openFoodDetail(f, { date: date, mealId: mealId, picker: sh }); });
        }

        function foodRow(f, extraSub) {
          var kc = (f.per100 && f.per100['energy-kcal']) || 0;
          var unit = f.unit === 'ml' ? '100 ml' : '100 g';
          /* Une fiche sans tableau nutritionnel n'est pas un aliment à 0 kcal. */
          var kcText = f.hasNutrition === false ? '?\n' + unit : Math.round(kc) + ' kcal\n' + unit;
          var subBits = [];
          if (f.brand) subBits.push(f.brand);
          if (extraSub) subBits.push(extraSub);
          if (f.source === 'base') subBits.push(FB.CATEGORIES[f.category] || 'Base');
          var row = el('div', { class: 'result' }, [
            f.image ? el('img', { class: 'thumb', src: f.image, alt: '', loading: 'lazy',
              onerror: function (ev) { ev.target.style.display = 'none'; } }) : null,
            el('button', { class: 'info', style: 'background:none;text-align:left',
              onclick: function () { pickFood(f); } }, [
              el('div', { class: 'nm', text: f.name }),
              el('div', { class: 'sub' }, [
                document.createTextNode(subBits.join(' · ')),
                f.nutriscore ? el('span', { class: 'badge ns-' + f.nutriscore, text: f.nutriscore.toUpperCase(),
                                            style: 'margin-left:6px' }) : null
              ])
            ]),
            el('div', { class: 'kc', text: kcText, style: 'white-space:pre-line' }),
            el('button', { class: 'fav' + (S.isFavorite(f.key) ? ' on' : ''), text: S.isFavorite(f.key) ? '★' : '☆',
              'aria-label': 'Favori',
              onclick: function (ev) {
                ev.stopPropagation();
                if (!S.state.foods[f.key] && f.source !== 'base') S.putFood(f);
                S.toggleFavorite(f.key); draw();
              } })
          ]);
          return row;
        }

        /** Recherche locale, sur le nom comme sur la marque. */
        function matches(f, q) {
          if (!q) return true;
          return FB.fold((f.name || '') + ' ' + (f.brand || '')).indexOf(FB.fold(q)) >= 0;
        }

        function draw() {
          U.clear(results);
          var list = [], note = null;

          if (tab === 'recent') {
            list = S.state.recents.map(S.getFood).filter(Boolean)
                    .filter(function (f) { return matches(f, query); });
            if (!list.length) note = 'Les aliments que tu ajoutes apparaîtront ici.';
          } else if (tab === 'fav') {
            list = S.state.favorites.map(S.getFood).filter(Boolean)
                    .filter(function (f) { return matches(f, query); });
            if (!list.length) note = 'Touche ☆ sur un aliment pour le mettre en favori.';
          } else if (tab === 'base') {
            list = query ? FB.search(query, 60) : FB.LIST.slice(0, 60);
            if (!list.length) note = 'Aucun aliment de la base ne correspond. Essaie l’onglet « Produits ».';
          } else if (tab === 'mine') {
            list = Object.keys(S.state.foods).filter(function (k) { return k.indexOf('custom:') === 0; })
                         .map(function (k) { return S.state.foods[k]; })
                         .filter(function (f) { return matches(f, query); });
            if (!list.length) note = 'Crée un aliment avec ses valeurs si tu ne le trouves nulle part.';
          } else if (tab === 'meals') {
            if (!S.state.savedMeals.length) note = 'Aucun repas type enregistré.';
            S.state.savedMeals.forEach(function (tpl) {
              var kc = S.sumEntries(tpl.items)['energy-kcal'] || 0;
              results.appendChild(el('button', { class: 'result', style: 'display:flex',
                onclick: function () {
                  S.applyMealTemplate(tpl.id, date, mealId);
                  sh.close(); U.toast('« ' + tpl.name + ' » ajouté'); render();
                } }, [
                el('div', { class: 'info' }, [
                  el('div', { class: 'nm', text: tpl.name }),
                  el('div', { class: 'sub', text: tpl.items.length + ' aliments' })
                ]),
                el('div', { class: 'kc', text: fmtInt(kc) + ' kcal' })
              ]));
            });
          } else if (tab === 'off') {
            var chips = brandChips();
            if (chips) results.appendChild(chips);
            if (offState === 'loading') note = 'Recherche en cours…';
            else if (offState === 'offline') note = 'Hors connexion : seuls la base intégrée et tes aliments sont disponibles.';
            else if (offState === 'error') note = 'La recherche de produits est momentanément indisponible. Réessaie dans un instant.';
            else if (offState === 'idle') note = 'Tape au moins deux lettres : un aliment, une marque, ou les deux (« skyr danone »).';
            else {
              list = offResults || [];
              if (!list.length) {
                note = 'Aucun produit trouvé pour « ' + [query, brandKey && brandKey.replace(/^[a-z]{2}:/, '')]
                  .filter(Boolean).join(' · ') + ' ».';
              }
            }
          }

          if (tab !== 'meals') list.forEach(function (f) { results.appendChild(foodRow(f)); });
          if (note) results.appendChild(el('div', { class: 'empty-hint', text: note }));

          if (tab === 'mine' || tab === 'base') {
            results.appendChild(el('button', { class: 'btn grow', style: 'width:100%;margin-top:14px',
              onclick: function () { openCustomFood(date, mealId, sh); } }, ['＋  Créer un aliment']));
          }
        }

        syncTabs(); draw();
      }
    });
  }

  function mealLabel(id) {
    var m = S.MEALS.filter(function (x) { return x.id === id; })[0];
    return m ? m.label.toLowerCase() : '';
  }

  /* ==================================================================== */
  /*  FICHE ALIMENT / QUANTITÉ                                            */
  /* ==================================================================== */

  function openFoodDetail(food, ctx) {
    if (!food) { U.toast('Aliment introuvable'); return; }
    var editing = !!(ctx && ctx.entry);
    var unitLabel = food.unit === 'ml' ? 'ml' : 'g';

    U.openSheet({
      title: food.name,
      build: function (sh) {
        /* Portion par défaut : la portion indiquée sur l'emballage si elle est
           raisonnable, jamais le conditionnement entier. */
        var defPortion = null;
        (food.portions || []).forEach(function (p) {
          if (defPortion) return;
          if (p.g > 0 && p.g <= 250) defPortion = p;
        });
        var qty = editing ? ctx.entry.q : (defPortion ? defPortion.g : 100);
        var portionLabel = editing ? ctx.entry.p : (defPortion ? defPortion.label : null);
        var mealId = ctx.mealId;

        /* ---- En-tête : marque, repères qualité ---- */
        var headBits = el('div', { class: 'empty-hint', style: 'margin-top:-4px' }, [
          document.createTextNode([food.brand, food.quantity].filter(Boolean).join(' · ')),
          food.nutriscore ? el('span', { class: 'badge ns-' + food.nutriscore, style: 'margin-left:6px',
                                         text: 'Nutri-Score ' + food.nutriscore.toUpperCase() }) : null,
          food.nova ? el('span', { class: 'badge nova', style: 'margin-left:6px', text: 'NOVA ' + food.nova }) : null,
          food.microsEstimated ? el('span', { class: 'badge est', style: 'margin-left:6px',
                                              text: 'micros estimés' }) : null,
          food.preparedValues ? el('span', { class: 'badge est', style: 'margin-left:6px',
                                             text: 'produit préparé' }) : null,
          food.energyComputed ? el('span', { class: 'badge est', style: 'margin-left:6px',
                                             text: 'énergie calculée' }) : null
        ]);
        sh.body.appendChild(headBits);

        if (food.hasNutrition === false) {
          /* Sans tableau nutritionnel, ajouter le produit tel quel compterait
             zéro calorie sans le dire : mieux vaut proposer la saisie. */
          sh.body.appendChild(el('div', { class: 'callout', style: 'margin:10px 0 0' }, [
            el('span', { class: 'ic', text: '⚠︎' }),
            el('div', {}, [
              el('div', { text: 'OpenFoodFacts ne connaît pas les valeurs nutritionnelles de ce produit. Ajouté tel quel, il compterait 0 kcal.' }),
              el('button', { class: 'btn primary grow', style: 'width:100%;margin-top:10px',
                onclick: function () {
                  sh.close();
                  openCustomFood(ctx && ctx.date, ctx && ctx.mealId, ctx && ctx.picker,
                                 food.barcode, food);
                } }, ['Saisir les valeurs de l’étiquette'])
            ])
          ]));
        } else if (food.preparedValues) {
          sh.body.appendChild(el('div', { class: 'empty-hint', style: 'text-align:left;margin:6px 0 0',
            text: 'Valeurs déclarées pour le produit préparé (une fois cuit ou reconstitué).' }));
        }

        /* ---- Portions proposées ---- */
        var portions = (food.portions || []).slice();
        var std = food.unit === 'ml' ? [['100 ml', 100], ['200 ml', 200], ['330 ml', 330]]
                                     : [['50 g', 50], ['100 g', 100], ['150 g', 150]];
        std.forEach(function (p) {
          if (!portions.some(function (x) { return Math.abs(x.g - p[1]) < 0.5; })) {
            portions.push({ label: p[0], g: p[1] });
          }
        });

        var qtyInput = el('input', { class: 'input', type: 'number', min: '0', step: '1', inputmode: 'decimal',
          value: String(Math.round(qty)) });
        var chipsWrap = el('div', { class: 'chips', style: 'margin-bottom:12px' });

        function syncChips() {
          U.clear(chipsWrap);
          portions.forEach(function (p) {
            chipsWrap.appendChild(el('button', { class: 'chip',
              'aria-pressed': Math.abs(Number(qtyInput.value) - p.g) < 0.5 ? 'true' : 'false',
              onclick: function () {
                qtyInput.value = String(Math.round(p.g));
                portionLabel = p.label;
                syncChips(); updatePreview();
              } }, [p.label]));
          });
        }

        sh.body.appendChild(el('div', { class: 'field', style: 'margin-top:14px' }, [
          el('label', { text: 'Portion' }), chipsWrap,
          el('label', { text: 'Quantité (' + unitLabel + ')' }), qtyInput
        ]));

        var preview = el('div', { class: 'card' });
        sh.body.appendChild(preview);

        var microsBox = el('div');
        sh.body.appendChild(microsBox);

        function updatePreview() {
          var q = parseFloat(String(qtyInput.value).replace(',', '.')) || 0;
          var f = q / 100;
          var per = food.per100 || {};
          U.clear(preview);
          preview.appendChild(el('div', { class: 'hero', style: 'padding:0 0 6px' }, [
            el('p', { class: 'value', style: 'font-size:40px' }, [
              document.createTextNode(fmtInt((per['energy-kcal'] || 0) * f)),
              el('span', { class: 'unit', text: 'kcal' })
            ])
          ]));
          preview.appendChild(el('div', { class: 'empty-hint', style: 'text-align:center;margin:-2px 0 12px',
            text: 'part de tes objectifs du jour' }));
          preview.appendChild(el('div', { class: 'meter-list' }, MACROS.map(function (m) {
            var t = S.targets();
            return U.meterRow({ name: m.label, value: (per[m.id] || 0) * f, target: t[m.key],
                                unit: 'g', fill: m.fill, kind: 'target', swatch: true, digits: 1,
                                note: null });
          })));
          var extras = [['fiber', 'Fibres', 'g'], ['sugars', 'Sucres', 'g'], ['saturated-fat', 'Saturés', 'g'], ['salt', 'Sel', 'g']]
            .filter(function (x) { return per[x[0]] != null; })
            .map(function (x) { return x[1] + ' ' + fmt((per[x[0]] || 0) * f, 1) + ' ' + x[2]; });
          if (extras.length) preview.appendChild(el('div', { class: 'empty-hint', text: extras.join(' · ') }));
        }

        /* ---- Micronutriments de l'aliment, repliés par défaut ---- */
        var microsOpen = false;
        function drawMicros() {
          U.clear(microsBox);
          microsBox.appendChild(el('button', { class: 'btn grow', style: 'width:100%',
            onclick: function () { microsOpen = !microsOpen; drawMicros(); } },
            [microsOpen ? 'Masquer les micronutriments' : 'Voir les micronutriments']));
          if (!microsOpen) return;
          var q = parseFloat(String(qtyInput.value).replace(',', '.')) || 0;
          var f = q / 100;
          var rows = [];
          N.MICROS.forEach(function (m) {
            var g = (food.per100 || {})[m.off];
            if (m.off === '@epa+dha' && g == null) {
              g = ((food.per100 || {})['eicosapentaenoic-acid'] || 0) + ((food.per100 || {})['docosahexaenoic-acid'] || 0);
              if (!g) g = null;
            }
            if (g == null || g === 0) return;
            var val = g * f * N.unitFactor(m.unit);
            rows.push(el('div', { class: 'meter-row' }, [
              el('div', { class: 'name', text: m.label }),
              el('span', { class: 'figure' }, [el('b', { text: fmt(val, m.unit === 'µg' ? 0 : 2) }), ' ' + m.unit])
            ]));
          });
          if (!rows.length) {
            microsBox.appendChild(el('div', { class: 'empty-hint',
              text: 'Aucune donnée micronutriment pour cet aliment.' }));
          } else {
            microsBox.appendChild(el('div', { class: 'card' }, [el('div', { class: 'meter-list' }, rows)]));
          }
        }

        qtyInput.addEventListener('input', function () { portionLabel = null; syncChips(); updatePreview(); if (microsOpen) drawMicros(); });

        /* ---- Choix du repas ---- */
        var mealSel = el('select', { class: 'input', onchange: function () { mealId = mealSel.value; } },
          S.MEALS.map(function (m) { return el('option', { value: m.id, selected: m.id === mealId, text: m.label }); }));
        sh.body.appendChild(el('div', { class: 'field' }, [el('label', { text: 'Repas' }), mealSel]));

        if (food.barcode) {
          sh.body.appendChild(el('div', { class: 'empty-hint' }, [
            document.createTextNode('Code-barres ' + food.barcode + ' · '),
            el('a', { href: global.OFF.productUrl(food.barcode), target: '_blank', rel: 'noopener',
                      text: 'fiche OpenFoodFacts' })
          ]));
        }

        /* ---- Validation ---- */
        var foot = el('div', { class: 'sheet-foot' });
        if (editing) {
          foot.appendChild(el('button', { class: 'btn danger', onclick: function () {
            S.removeEntry(ctx.date, ctx.mealId, ctx.entry.id); sh.close(); U.toast('Supprimé'); render();
          } }, ['Supprimer']));
        }
        foot.appendChild(el('button', { class: 'btn primary grow', onclick: function () {
          var q = parseFloat(String(qtyInput.value).replace(',', '.')) || 0;
          if (q <= 0) { U.toast('Indique une quantité.'); return; }
          if (editing) {
            if (mealId !== ctx.mealId) {
              S.removeEntry(ctx.date, ctx.mealId, ctx.entry.id);
              S.addEntry(ctx.date, mealId, food, q, portionLabel);
            } else {
              S.updateEntry(ctx.date, ctx.mealId, ctx.entry.id, q, portionLabel);
            }
            U.toast('Modifié');
          } else {
            S.addEntry(ctx.date, mealId, food, q, portionLabel);
            U.toast(food.name + ' ajouté');
          }
          U.haptic();
          sh.close();
          if (ctx.picker) ctx.picker.close();
          render();
        } }, [editing ? 'Enregistrer' : 'Ajouter']));
        sh.body.parentNode.appendChild(foot);

        syncChips(); updatePreview(); drawMicros();
      }
    });
  }

  /* ==================================================================== */
  /*  SCANNER                                                             */
  /* ==================================================================== */

  function openScanner(date, mealId) {
    U.openSheet({
      title: 'Scanner un code-barres',
      onClose: function () { global.Scanner.stop(); },
      build: function (sh) {
        var video = el('video', { playsinline: true, muted: true, autoplay: true });
        var wrap = el('div', { class: 'scanner-wrap' }, [video, el('div', { class: 'scan-frame' })]);
        sh.body.appendChild(wrap);
        var status = el('div', { class: 'scan-status', text: 'Vise le code-barres du produit.' });
        sh.body.appendChild(status);

        var busy = false;
        function handle(code) {
          if (busy) return;
          if (!global.OFF.validBarcode(code)) { return; }
          busy = true;
          U.haptic(30);
          status.textContent = 'Code ' + code + ' — recherche du produit…';
          global.OFF.getProduct(code).then(function (r) {
            global.Scanner.stop();
            sh.close();
            if (r.cached) U.toast('Produit chargé depuis le cache');
            openFoodDetail(r.food, { date: date, mealId: mealId });
          }).catch(function (e) {
            busy = false;
            if (e.code === 'notfound') {
              status.textContent = 'Produit inconnu dans la base.';
              sh.body.appendChild(el('button', { class: 'btn primary grow', style: 'width:100%;margin-top:10px',
                onclick: function () {
                  global.Scanner.stop(); sh.close();
                  openCustomFood(date, mealId, null, code);
                } }, ['Créer ce produit moi-même']));
            } else {
              status.textContent = e.message + ' — réessaie, ou saisis le code à la main.';
            }
          });
        }

        global.Scanner.start(video, handle, function (err) {
          U.clear(wrap);
          wrap.style.aspectRatio = 'auto';
          wrap.style.background = 'transparent';
          wrap.appendChild(el('div', { class: 'callout' }, [
            el('span', { class: 'ic', text: '📷' }), el('div', { text: err.message })
          ]));
        }).then(function () {
          if (global.Scanner.hasTorch()) {
            var on = false;
            sh.body.insertBefore(el('button', { class: 'btn grow', style: 'width:100%;margin-top:10px',
              onclick: function (ev) { on = !on; global.Scanner.setTorch(on); ev.target.textContent = on ? '🔦 Éteindre' : '🔦 Lampe'; }
            }, ['🔦 Lampe']), status.nextSibling);
          }
        });

        /* Saisie manuelle, utile quand le code est abîmé. */
        var manual = el('input', { class: 'input', type: 'tel', inputmode: 'numeric',
          placeholder: 'ou saisis le code à 13 chiffres' });
        sh.body.appendChild(el('div', { class: 'field', style: 'margin-top:14px' }, [
          manual,
          el('button', { class: 'btn grow', style: 'width:100%;margin-top:10px',
            onclick: function () {
              var c = manual.value.replace(/\D/g, '');
              if (c.length < 8) { U.toast('Code trop court'); return; }
              busy = false; handle(c);
            } }, ['Chercher ce code'])
        ]));

        /* Repli : photo du code-barres, utile si la caméra en direct est refusée. */
        var fileInput = el('input', { type: 'file', accept: 'image/*', capture: 'environment', style: 'display:none' });
        fileInput.addEventListener('change', function () {
          if (!fileInput.files || !fileInput.files[0]) return;
          status.textContent = 'Lecture de l’image…';
          global.Scanner.decodeImage(fileInput.files[0]).then(function (code) {
            busy = false; handle(code);
          }).catch(function (e) { status.textContent = e.message; });
        });
        sh.body.appendChild(fileInput);
        sh.body.appendChild(el('button', { class: 'btn grow', style: 'width:100%',
          onclick: function () { fileInput.click(); } }, ['📷  Prendre une photo du code']));
      }
    });
  }

  /* ==================================================================== */
  /*  ALIMENT PERSONNALISÉ                                                */
  /* ==================================================================== */

  function openCustomFood(date, mealId, picker, barcode, prefill) {
    U.openSheet({
      title: prefill && prefill.name ? 'Compléter ce produit' : 'Créer un aliment',
      build: function (sh) {
        var fields = {};
        function f(key, label, unit, step) {
          var i = el('input', { class: 'input', type: 'number', inputmode: 'decimal', step: step || '0.1', min: '0' });
          fields[key] = i;
          return el('div', { class: 'field' }, [el('label', { text: label + (unit ? ' (' + unit + ')' : '') }), i]);
        }
        var nameI = el('input', { class: 'input', placeholder: 'Nom de l’aliment' });
        var brandI = el('input', { class: 'input', placeholder: 'Marque (facultatif)' });
        sh.body.appendChild(el('div', { class: 'field' }, [el('label', { text: 'Nom' }), nameI]));
        sh.body.appendChild(el('div', { class: 'field' }, [el('label', { text: 'Marque' }), brandI]));
        sh.body.appendChild(el('div', { class: 'callout', style: 'margin-bottom:14px' }, [
          el('span', { class: 'ic', text: '📋' }),
          el('div', { text: 'Recopie les valeurs du tableau nutritionnel, pour 100 g ou 100 ml.' })
        ]));
        sh.body.appendChild(f('energy-kcal', 'Énergie', 'kcal / 100 g', '1'));
        sh.body.appendChild(el('div', { class: 'row2' }, [f('proteins', 'Protéines', 'g'), f('carbohydrates', 'Glucides', 'g')]));
        sh.body.appendChild(el('div', { class: 'row2' }, [f('fat', 'Lipides', 'g'), f('saturated-fat', 'dont saturés', 'g')]));
        sh.body.appendChild(el('div', { class: 'row2' }, [f('sugars', 'dont sucres', 'g'), f('fiber', 'Fibres', 'g')]));
        sh.body.appendChild(f('salt', 'Sel', 'g'));

        var servI = el('input', { class: 'input', type: 'number', inputmode: 'decimal', min: '0',
                                  placeholder: 'ex. 30' });
        sh.body.appendChild(el('div', { class: 'field' }, [
          el('label', { text: 'Poids d’une portion (g, facultatif)' }), servI]));

        var isDrink = false;
        var seg = el('div', { class: 'seg-control' }, [
          el('button', { 'aria-pressed': 'true', text: 'Solide (g)' }),
          el('button', { 'aria-pressed': 'false', text: 'Liquide (ml)' })
        ]);
        Array.prototype.forEach.call(seg.children, function (b, i) {
          b.addEventListener('click', function () {
            isDrink = i === 1;
            Array.prototype.forEach.call(seg.children, function (x, j) { x.setAttribute('aria-pressed', i === j ? 'true' : 'false'); });
          });
        });
        sh.body.appendChild(el('div', { class: 'field' }, [el('label', { text: 'Unité' }), seg]));

        /* Ce qu'OpenFoodFacts connaissait déjà est repris, pour n'avoir à
           recopier que ce qui manque. */
        if (prefill) {
          nameI.value = prefill.name || '';
          brandI.value = prefill.brand || '';
          var pre = prefill.per100 || {};
          Object.keys(fields).forEach(function (k) {
            var v = pre[k];
            if (k === 'energy-kcal' && prefill.hasNutrition === false) return;
            if (v != null && isFinite(v)) fields[k].value = String(Math.round(v * 100) / 100);
          });
          if (prefill.servingG > 0) servI.value = String(Math.round(prefill.servingG));
          if (prefill.unit === 'ml') {
            isDrink = true;
            Array.prototype.forEach.call(seg.children, function (x, j) {
              x.setAttribute('aria-pressed', j === 1 ? 'true' : 'false');
            });
          }
        }

        sh.body.appendChild(el('button', { class: 'btn primary grow', style: 'width:100%',
          onclick: function () {
            var name = nameI.value.trim();
            if (!name) { U.toast('Donne un nom à cet aliment.'); return; }
            var per = {};
            Object.keys(fields).forEach(function (k) {
              var v = parseFloat(String(fields[k].value).replace(',', '.'));
              if (isFinite(v)) per[k] = v;
            });
            if (!per['energy-kcal']) {
              per['energy-kcal'] = (per.proteins || 0) * 4 + (per.carbohydrates || 0) * 4 + (per.fat || 0) * 9;
            }
            if (per.salt != null) per.sodium = per.salt / 2.5;
            var serv = parseFloat(String(servI.value).replace(',', '.'));
            var food = {
              key: barcode ? 'off:' + barcode : null,
              source: barcode ? 'off' : 'custom',
              barcode: barcode || null,
              name: name, brand: brandI.value.trim(),
              unit: isDrink ? 'ml' : 'g',
              per100: per,
              portions: isFinite(serv) && serv > 0 ? [{ label: '1 portion (' + serv + ' g)', g: serv }] : [],
              hasNutrition: true,
              custom: true
            };
            S.putFood(food);
            S.save();
            sh.close();
            if (picker) picker.close();
            openFoodDetail(food, { date: date || S.iso(), mealId: mealId || 'snack' });
          } }, ['Créer et ajouter']));
      }
    });
  }

  /* ==================================================================== */
  /*  POIDS                                                               */
  /* ==================================================================== */

  function openWeightSheet() {
    U.openSheet({
      title: 'Enregistrer une pesée',
      build: function (sh) {
        var today = S.iso();
        var dateI = el('input', { class: 'input', type: 'date', value: today, max: today });
        var kgI = el('input', { class: 'input', type: 'number', inputmode: 'decimal', step: '0.1',
          value: String(S.state.weights[today] != null ? S.state.weights[today] : S.state.profile.weightKg) });
        sh.body.appendChild(el('div', { class: 'field' }, [el('label', { text: 'Poids (kg)' }), kgI]));
        sh.body.appendChild(el('div', { class: 'field' }, [el('label', { text: 'Date' }), dateI]));
        sh.body.appendChild(el('div', { class: 'callout' }, [
          el('span', { class: 'ic', text: '💡' }),
          el('div', { text: 'Pèse-toi le matin à jeun, après être passé aux toilettes. Une pesée isolée ne veut rien dire : c’est la moyenne sur 7 jours qui compte.' })
        ]));
        sh.body.appendChild(el('button', { class: 'btn primary grow', style: 'width:100%;margin-top:14px',
          onclick: function () {
            var kg = parseFloat(String(kgI.value).replace(',', '.'));
            if (!isFinite(kg) || kg < 20 || kg > 400) { U.toast('Poids invalide'); return; }
            S.setWeight(dateI.value || today, kg);
            sh.close(); U.haptic(); U.toast('Pesée enregistrée'); render();
          } }, ['Enregistrer']));
      }
    });
  }

  /* ==================================================================== */
  /*  PROFIL ET RÉGLAGES                                                  */
  /* ==================================================================== */

  function renderProfile() {
    var host = document.getElementById('screen-profile');
    U.clear(host);
    var p = S.state.profile;
    var t = S.targets();

    function field(label, node, hint) {
      return el('div', { class: 'field' }, [el('label', { text: label }), node,
        hint ? el('div', { class: 'hint', text: hint }) : null]);
    }
    function numInput(key, step, min, max, onChange) {
      var i = el('input', { class: 'input', type: 'number', inputmode: 'decimal', step: step || '1',
        min: min, max: max, value: p[key] != null ? String(p[key]) : '' });
      i.addEventListener('change', function () {
        var v = parseFloat(String(i.value).replace(',', '.'));
        p[key] = isFinite(v) ? v : null;
        S.save(); (onChange || render)();
      });
      return i;
    }

    /* ----------------------------------------------------- Mensurations */
    var sexSeg = el('div', { class: 'seg-control' }, [
      el('button', { 'aria-pressed': p.sex === 'male' ? 'true' : 'false', text: 'Homme',
        onclick: function () { p.sex = 'male'; S.save(); render(); } }),
      el('button', { 'aria-pressed': p.sex === 'female' ? 'true' : 'false', text: 'Femme',
        onclick: function () { p.sex = 'female'; S.save(); render(); } })
    ]);

    host.appendChild(el('div', { class: 'card' }, [
      el('div', { class: 'card-head' }, [el('h2', { text: 'Mon profil' })]),
      field('Sexe biologique', sexSeg, 'Utilisé par les formules de dépense énergétique et les références en micronutriments.'),
      el('div', { class: 'row2' }, [
        field('Âge', numInput('age', '1', '10', '110')),
        field('Taille (cm)', numInput('heightCm', '1', '100', '250'))
      ]),
      el('div', { class: 'row2' }, [
        field('Poids (kg)', numInput('weightKg', '0.1', '20', '400', function () {
          S.setWeight(S.iso(), p.weightKg); render();
        })),
        field('Masse grasse (%)', numInput('bodyFatPct', '0.5', '3', '70'), 'Facultatif')
      ]),
      field('Formule', (function () {
        var s = el('select', { class: 'input', onchange: function () { p.formula = s.value; S.save(); render(); } }, [
          el('option', { value: 'mifflin', selected: p.formula === 'mifflin', text: 'Mifflin-St Jeor (standard)' }),
          el('option', { value: 'katch', selected: p.formula === 'katch', text: 'Katch-McArdle (si masse grasse connue)' })
        ]);
        return s;
      })(), p.formula === 'katch' && p.bodyFatPct == null
        ? 'Renseigne ta masse grasse, sinon Mifflin-St Jeor est utilisée.' : null),
      field('Niveau d’activité', (function () {
        var s = el('select', { class: 'input', onchange: function () { p.activity = s.value; S.save(); render(); } },
          N.ACTIVITY.map(function (a) {
            return el('option', { value: a.id, selected: p.activity === a.id,
              text: a.label + '  (× ' + String(a.nap).replace('.', ',') + ')' });
          }));
        return s;
      })(), (N.ACTIVITY.filter(function (a) { return a.id === p.activity; })[0] || {}).hint)
    ]));

    /* ----------------------------------------------------------- Objectif */
    var goalSeg = el('div', { class: 'seg-control' }, N.GOALS.map(function (g) {
      return el('button', { 'aria-pressed': p.goal === g.id ? 'true' : 'false',
        text: g.id === 'cut' ? 'Sèche' : g.id === 'bulk' ? 'Masse' : 'Maintien',
        onclick: function () {
          p.goal = g.id;
          var rates = N.RATES[g.id];
          p.rateKgPerWeek = g.id === 'maintain' ? 0 : rates[Math.min(1, rates.length - 1)];
          p.proteinPerKg = null; p.fatPct = null;
          S.save(); render();
        } });
    }));

    var rateChips = el('div', { class: 'chips' }, (N.RATES[p.goal] || [0]).map(function (r) {
      var label = r === 0 ? 'Stable' : (p.goal === 'cut' ? '−' : '+') + String(r).replace('.', ',') + ' kg/sem';
      return el('button', { class: 'chip', 'aria-pressed': Math.abs((p.rateKgPerWeek || 0) - r) < 1e-6 ? 'true' : 'false',
        onclick: function () { p.rateKgPerWeek = r; S.save(); render(); } }, [label]);
    }));

    host.appendChild(el('div', { class: 'card' }, [
      el('div', { class: 'card-head' }, [el('h2', { text: 'Objectif' })]),
      field('Direction', goalSeg),
      p.goal !== 'maintain' ? field('Rythme visé', rateChips,
        'Un rythme modéré préserve la masse musculaire en sèche et limite la prise de gras en prise de masse.') : null,
      field('Poids cible (kg)', numInput('targetWeightKg', '0.5', '20', '400'), 'Facultatif — sert à la projection.')
    ]));

    /* ------------------------------------------------- Objectifs calculés */
    var macroEdit = el('div', { class: 'card' }, [
      el('div', { class: 'card-head' }, [
        el('h2', { text: 'Objectifs quotidiens' }), el('div', { class: 'spacer' }),
        el('button', { class: 'link', text: p.manualTargets ? 'Revenir au calcul' : 'Saisir à la main',
          onclick: function () {
            p.manualTargets = !p.manualTargets;
            if (p.manualTargets) {
              p.customTargets = { kcal: t.kcal, protein: t.protein, carbs: t.carbs, fat: t.fat, fiber: t.fiber };
            }
            S.save(); render();
          } })
      ]),
      el('div', { class: 'stat-grid' }, [
        el('div', { class: 'stat' }, [el('div', { class: 'l', text: 'Calories' }),
          el('div', { class: 'v' }, [document.createTextNode(fmtInt(t.kcal)), el('small', { text: ' kcal' })])]),
        el('div', { class: 'stat' }, [el('div', { class: 'l', text: 'Protéines' }),
          el('div', { class: 'v' }, [document.createTextNode(fmtInt(t.protein)), el('small', { text: ' g · ' + fmt(t.proteinPerKg, 1) + ' g/kg' })])]),
        el('div', { class: 'stat' }, [el('div', { class: 'l', text: 'Glucides' }),
          el('div', { class: 'v' }, [document.createTextNode(fmtInt(t.carbs)), el('small', { text: ' g' })])]),
        el('div', { class: 'stat' }, [el('div', { class: 'l', text: 'Lipides' }),
          el('div', { class: 'v' }, [document.createTextNode(fmtInt(t.fat)), el('small', { text: ' g · ' + t.fatPct + ' %' })])])
      ])
    ]);

    if (p.manualTargets) {
      var ct = p.customTargets || {};
      [['kcal', 'Calories (kcal)'], ['protein', 'Protéines (g)'], ['carbs', 'Glucides (g)'],
       ['fat', 'Lipides (g)'], ['fiber', 'Fibres (g)']].forEach(function (x) {
        var i = el('input', { class: 'input', type: 'number', inputmode: 'numeric', min: '0',
          value: ct[x[0]] != null ? String(ct[x[0]]) : '' });
        i.addEventListener('change', function () {
          p.customTargets = p.customTargets || {};
          var v = parseFloat(i.value);
          p.customTargets[x[0]] = isFinite(v) ? v : null;
          S.save(); render();
        });
        macroEdit.appendChild(el('div', { class: 'field', style: 'margin-top:12px' },
          [el('label', { text: x[1] }), i]));
      });
    } else {
      var pk = el('input', { class: 'input', type: 'number', step: '0.1', min: '0.8', max: '3.5', inputmode: 'decimal',
        value: String(t.proteinPerKg) });
      pk.addEventListener('change', function () {
        var v = parseFloat(String(pk.value).replace(',', '.'));
        p.proteinPerKg = isFinite(v) ? v : null; S.save(); render();
      });
      var fp = el('input', { class: 'input', type: 'number', step: '1', min: '15', max: '60', inputmode: 'numeric',
        value: String(t.fatPct) });
      fp.addEventListener('change', function () {
        var v = parseFloat(fp.value);
        p.fatPct = isFinite(v) ? v : null; S.save(); render();
      });
      macroEdit.appendChild(el('div', { class: 'row2', style: 'margin-top:14px' }, [
        field('Protéines (g/kg)', pk), field('Lipides (% des kcal)', fp)
      ]));
      macroEdit.appendChild(el('div', { class: 'hint',
        text: 'Les glucides prennent les calories restantes. Valeurs par défaut : ' +
              N.defaultProteinPerKg(p.goal) + ' g/kg de protéines et ' + N.defaultFatPct(p.goal) + ' % de lipides pour cet objectif.' }));
    }
    host.appendChild(macroEdit);

    /* ---------------------------------------------------------- Mesures */
    var bmi = N.bmi(p);
    host.appendChild(el('div', { class: 'card' }, [
      el('div', { class: 'card-head' }, [el('h2', { text: 'Repères' })]),
      el('div', { class: 'stat-grid' }, [
        el('div', { class: 'stat' }, [el('div', { class: 'l', text: 'IMC' }),
          el('div', { class: 'v' }, [document.createTextNode(bmi != null ? fmt(bmi, 1) : '—')])]),
        el('div', { class: 'stat' }, [el('div', { class: 'l', text: 'Interprétation' }),
          el('div', { class: 'v', style: 'font-size:14px', text: N.bmiLabel(bmi) })])
      ]),
      el('div', { class: 'hint', style: 'margin-top:10px',
        text: 'L’IMC ne distingue pas muscle et graisse : chez une personne entraînée il surestime la corpulence. C’est un repère de population, pas un diagnostic.' })
    ]));

    /* -------------------------------------------------------- Réglages */
    var themeSeg = el('div', { class: 'seg-control' }, [['auto', 'Auto'], ['light', 'Clair'], ['dark', 'Sombre']].map(function (x) {
      return el('button', { 'aria-pressed': (S.state.settings.theme || 'auto') === x[0] ? 'true' : 'false', text: x[1],
        onclick: function () { S.state.settings.theme = x[0]; S.save(); applyTheme(); render(); } });
    }));

    var fileIn = el('input', { type: 'file', accept: 'application/json,.json', style: 'display:none' });
    fileIn.addEventListener('change', function () {
      var f = fileIn.files && fileIn.files[0];
      if (!f) return;
      var fr = new FileReader();
      fr.onload = function () {
        try { S.importJSON(String(fr.result)); U.toast('Sauvegarde restaurée'); render(); }
        catch (e) { U.toast('Fichier illisible'); }
      };
      fr.readAsText(f);
    });

    host.appendChild(el('div', { class: 'card' }, [
      el('div', { class: 'card-head' }, [el('h2', { text: 'Réglages' })]),
      field('Thème', themeSeg),
      el('div', { class: 'add-row' }, [
        el('button', { class: 'btn grow', onclick: exportBackup }, ['⬇︎  Exporter mes données']),
        el('button', { class: 'btn grow', onclick: function () { fileIn.click(); } }, ['⬆︎  Importer'])
      ]),
      fileIn,
      el('div', { class: 'hint', style: 'margin-top:10px',
        text: 'Tout est stocké sur cet appareil (' + S.storageKB() + ' Ko utilisés). Exporte de temps en temps : effacer les données de Safari effacerait aussi ton journal.' }),
      el('button', { class: 'btn danger grow', style: 'width:100%;margin-top:12px',
        onclick: function () {
          if (confirmDialog('Effacer définitivement toutes les données ?')) { S.resetAll(); U.toast('Données effacées'); render(); }
        } }, ['Tout effacer'])
    ]));

    host.appendChild(el('div', { class: 'card' }, [
      el('div', { class: 'card-head' }, [el('h2', { text: 'À propos' })]),
      el('div', { class: 'hint' }, [
        document.createTextNode('Données produits : '),
        el('a', { href: 'https://world.openfoodfacts.org', target: '_blank', rel: 'noopener', text: 'OpenFoodFacts' }),
        document.createTextNode(' (base collaborative sous licence ouverte — les valeurs sont saisies par des contributeurs et peuvent comporter des erreurs). ' +
          'Base intégrée et références journalières : tables de composition et repères ANSES / EFSA. ' +
          'Cette application n’est pas un dispositif médical ; en cas de pathologie, de grossesse ou de trouble du comportement alimentaire, parles-en à un professionnel de santé.')
      ])
    ]));
  }

  function exportBackup() {
    var blob = new Blob([S.exportJSON()], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'suivi-calories-' + S.iso() + '.json';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  /* ==================================================================== */
  /*  PREMIÈRE OUVERTURE                                                  */
  /* ==================================================================== */

  function onboarding() {
    var p = S.state.profile;
    U.openSheet({
      title: 'Bienvenue',
      build: function (sh) {
        sh.body.appendChild(el('div', { class: 'callout', style: 'margin-bottom:16px' }, [
          el('span', { class: 'ic', text: '👋' }),
          el('div', { text: 'Quelques informations pour calculer tes besoins. Tu pourras tout modifier ensuite dans l’onglet Profil.' })
        ]));
        var sex = p.sex;
        var seg = el('div', { class: 'seg-control' }, [
          el('button', { 'aria-pressed': 'true', text: 'Homme' }),
          el('button', { 'aria-pressed': 'false', text: 'Femme' })
        ]);
        Array.prototype.forEach.call(seg.children, function (b, i) {
          b.addEventListener('click', function () {
            sex = i === 0 ? 'male' : 'female';
            Array.prototype.forEach.call(seg.children, function (x, j) { x.setAttribute('aria-pressed', i === j ? 'true' : 'false'); });
          });
        });
        var age = el('input', { class: 'input', type: 'number', inputmode: 'numeric', value: '25' });
        var height = el('input', { class: 'input', type: 'number', inputmode: 'numeric', value: '175' });
        var weight = el('input', { class: 'input', type: 'number', inputmode: 'decimal', step: '0.1', value: '70' });
        var act = el('select', { class: 'input' }, N.ACTIVITY.map(function (a) {
          return el('option', { value: a.id, selected: a.id === 'moderate', text: a.label + ' — ' + a.hint });
        }));
        var goal = el('select', { class: 'input' }, N.GOALS.map(function (g) {
          return el('option', { value: g.id, selected: g.id === 'maintain', text: g.label });
        }));

        sh.body.appendChild(el('div', { class: 'field' }, [el('label', { text: 'Sexe biologique' }), seg]));
        sh.body.appendChild(el('div', { class: 'row2' }, [
          el('div', { class: 'field' }, [el('label', { text: 'Âge' }), age]),
          el('div', { class: 'field' }, [el('label', { text: 'Taille (cm)' }), height])
        ]));
        sh.body.appendChild(el('div', { class: 'field' }, [el('label', { text: 'Poids (kg)' }), weight]));
        sh.body.appendChild(el('div', { class: 'field' }, [el('label', { text: 'Niveau d’activité' }), act]));
        sh.body.appendChild(el('div', { class: 'field' }, [el('label', { text: 'Objectif' }), goal]));

        sh.body.appendChild(el('button', { class: 'btn primary grow', style: 'width:100%',
          onclick: function () {
            p.sex = sex;
            p.age = parseInt(age.value, 10) || 25;
            p.heightCm = parseFloat(height.value) || 175;
            p.weightKg = parseFloat(String(weight.value).replace(',', '.')) || 70;
            p.activity = act.value;
            p.goal = goal.value;
            p.rateKgPerWeek = goal.value === 'maintain' ? 0 : (goal.value === 'cut' ? 0.5 : 0.25);
            p.onboarded = true;
            S.setWeight(S.iso(), p.weightKg);
            S.save();
            sh.close();
            render();
            U.toast('Objectifs calculés');
          } }, ['Commencer']));
      }
    });
  }

  /* ==================================================================== */
  /*  NAVIGATION                                                          */
  /* ==================================================================== */

  function switchTab(tab) {
    view.tab = tab;
    ['home', 'diary', 'profile'].forEach(function (t) {
      document.getElementById('screen-' + t).classList.toggle('active', t === tab);
      document.getElementById('tab-' + t).setAttribute('aria-selected', t === tab ? 'true' : 'false');
    });
    var titles = { home: 'Aujourd’hui', diary: 'Journal', profile: 'Profil' };
    document.getElementById('app-title').textContent = titles[tab];
    window.scrollTo(0, 0);
    render();
  }

  function applyTheme() {
    var th = (S.state.settings && S.state.settings.theme) || 'auto';
    if (th === 'auto') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', th);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      var dark = th === 'dark' || (th === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
      meta.setAttribute('content', dark ? '#0b0b0b' : '#f9f9f9');
    }
  }

  var renderQueued = false;
  function render() {
    if (renderQueued) return;
    renderQueued = true;
    requestAnimationFrame(function () {
      renderQueued = false;
      if (view.tab === 'home') renderHome();
      else if (view.tab === 'diary') renderDiary();
      else renderProfile();
    });
  }

  function init() {
    S.load();
    applyTheme();
    view.date = S.iso();

    document.getElementById('tab-home').addEventListener('click', function () { switchTab('home'); });
    document.getElementById('tab-diary').addEventListener('click', function () { switchTab('diary'); });
    document.getElementById('tab-profile').addEventListener('click', function () { switchTab('profile'); });
    document.getElementById('btn-scan').addEventListener('click', function () {
      openScanner(view.tab === 'diary' ? (view.date || S.iso()) : S.iso(), guessMeal());
    });

    window.addEventListener('kcal:storage-full', function () {
      U.toast('Stockage plein : exporte puis allège tes données.');
    });
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);

    /* Le journal doit suivre le passage à minuit si l'app reste ouverte. */
    setInterval(function () {
      if (view.date && view.date < S.iso() && view.tab === 'home') { view.date = S.iso(); render(); }
    }, 60000);

    window.addEventListener('resize', function () {
      if (view.tab === 'home') render();
    });

    switchTab('home');
    if (!S.state.profile.onboarded) setTimeout(onboarding, 350);
  }

  /** Repas probable selon l'heure, pour le bouton de scan rapide. */
  function guessMeal() {
    var h = new Date().getHours();
    if (h < 10.5) return 'breakfast';
    if (h < 15) return 'lunch';
    if (h < 18) return 'snack';
    if (h < 22) return 'dinner';
    return 'snack';
  }

  global.App = { init: init, render: render, switchTab: switchTab };
  document.addEventListener('DOMContentLoaded', init);
})(window);
