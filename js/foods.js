/* foods.js — base d'aliments courants, utilisable hors connexion.
   Valeurs pour 100 g (ou 100 ml), d'après les tables de composition de référence
   (CIQUAL / USDA). Ce sont des moyennes : un produit de marque scanné sera
   toujours plus précis. Les micronutriments ne sont renseignés que lorsqu'ils
   sont significatifs pour l'aliment.

   Format d'écriture compact :
   [id, nom, catégorie, kcal, protéines, glucides, lipides,
    {fi: fibres, su: sucres, sa: saturés, sel: sel(g)},
    {micros}, [[portion, grammes], ...]]

   Micros : ca fe mg ph k zn cu mn (mg) · se io (µg) · va vd ve vk vc (µg/mg)
            b1 b2 b3 b5 b6 (mg) · b9 b12 (µg) · o3 (g ALA) · ed (mg EPA+DHA)
            ch (mg cholestérol)                                                 */
(function (global) {
  'use strict';

  var RAW = [
    /* ---------------------------------------------------------- Viandes */
    ['poulet-blanc', 'Poulet, blanc, cuit', 'viande', 165, 31, 0, 3.6, {}, { k: 256, ph: 210, mg: 29, fe: 1, zn: 1, se: 22, b3: 13.7, b6: 0.6, b12: 0.3, ch: 85 }, [['1 blanc (150 g)', 150], ['100 g', 100]]],
    ['poulet-cuisse', 'Poulet, cuisse sans peau, cuit', 'viande', 185, 25, 0, 9, {}, { k: 230, ph: 180, fe: 1.3, zn: 2.4, se: 20, b3: 6, b12: 0.5, ch: 95 }, [['1 cuisse (130 g)', 130]]],
    ['dinde-escalope', 'Dinde, escalope, cuite', 'viande', 150, 30, 0, 2.5, {}, { k: 280, ph: 220, se: 25, b3: 11, b6: 0.6, zn: 1.7, ch: 70 }, [['1 escalope (120 g)', 120]]],
    ['boeuf-hache-5', 'Bœuf haché 5 % MG, cuit', 'viande', 160, 26, 0, 6, { sa: 2.7 }, { fe: 2.7, zn: 5.5, se: 18, b3: 5.5, b12: 2.5, ph: 200, k: 320, ch: 75 }, [['1 steak (125 g)', 125]]],
    ['boeuf-hache-15', 'Bœuf haché 15 % MG, cuit', 'viande', 220, 25, 0, 13, { sa: 5.5 }, { fe: 2.5, zn: 5.2, b12: 2.4, se: 17, ch: 80 }, [['1 steak (125 g)', 125]]],
    ['boeuf-bavette', 'Bœuf, bavette grillée', 'viande', 200, 28, 0, 9.5, { sa: 3.8 }, { fe: 2.8, zn: 6, b12: 2.6, se: 20, ch: 75 }, [['1 pièce (150 g)', 150]]],
    ['porc-filet', 'Porc, filet mignon, cuit', 'viande', 165, 29, 0, 5, { sa: 1.7 }, { b1: 0.9, b6: 0.6, se: 35, zn: 2, ph: 240, ch: 80 }, [['1 portion (130 g)', 130]]],
    ['jambon-blanc', 'Jambon blanc découenné', 'viande', 110, 19, 1, 3, { sel: 2.2 }, { b1: 0.6, se: 15, zn: 1.5, ph: 230, ch: 45 }, [['1 tranche (45 g)', 45]]],
    ['agneau-cotelette', 'Agneau, côtelette grillée', 'viande', 250, 25, 0, 16, { sa: 7 }, { fe: 1.8, zn: 4, b12: 2.5, ch: 90 }, [['1 côtelette (90 g)', 90]]],
    ['lardons', 'Lardons fumés', 'viande', 300, 16, 1, 26, { sa: 10, sel: 3 }, { se: 20, b1: 0.4, ch: 60 }, [['1 barquette (150 g)', 150], ['1 poignée (30 g)', 30]]],
    ['saucisse-toulouse', 'Saucisse de Toulouse, cuite', 'viande', 300, 18, 1, 25, { sa: 9.5, sel: 1.8 }, { fe: 1.2, zn: 2, b12: 1, ch: 70 }, [['1 saucisse (100 g)', 100]]],
    ['merguez', 'Merguez, cuite', 'viande', 290, 16, 1.5, 25, { sa: 10, sel: 1.9 }, { fe: 1.8, zn: 3, ch: 65 }, [['1 merguez (70 g)', 70]]],

    /* --------------------------------------------------------- Poissons */
    ['saumon', 'Saumon, cuit', 'poisson', 206, 22, 0, 13, { sa: 2.5 }, { vd: 11, se: 36, b12: 3.2, b3: 8, ph: 250, k: 380, ed: 2200, ch: 60 }, [['1 pavé (130 g)', 130]]],
    ['saumon-fume', 'Saumon fumé', 'poisson', 180, 23, 0, 9.5, { sel: 3 }, { vd: 9, se: 32, b12: 3, ed: 1600, ch: 35 }, [['1 tranche (30 g)', 30]]],
    ['cabillaud', 'Cabillaud, cuit', 'poisson', 90, 20, 0, 0.9, {}, { io: 110, se: 30, b12: 1, ph: 200, k: 400, ed: 200, ch: 50 }, [['1 dos (150 g)', 150]]],
    ['colin', 'Colin / lieu, cuit', 'poisson', 85, 18, 0, 1, {}, { io: 100, se: 28, b12: 1.2, ed: 250, ch: 50 }, [['1 filet (130 g)', 130]]],
    ['thon-naturel', 'Thon au naturel, égoutté', 'poisson', 116, 26, 0, 1, { sel: 0.9 }, { se: 80, vd: 2, b12: 2.5, b3: 13, ed: 300, ch: 40 }, [['1 boîte (112 g)', 112]]],
    ['sardine-huile', "Sardines à l'huile, égouttées", 'poisson', 220, 25, 0, 13, { sa: 3, sel: 0.9 }, { ca: 380, vd: 10, b12: 9, se: 50, fe: 2.5, ed: 1500, ch: 90 }, [['1 boîte (95 g)', 95]]],
    ['maquereau', 'Maquereau, cuit', 'poisson', 205, 19, 0, 14, { sa: 3.2 }, { vd: 8, b12: 8, se: 44, ed: 2600, ch: 70 }, [['1 filet (100 g)', 100]]],
    ['truite', 'Truite, cuite', 'poisson', 140, 21, 0, 6, { sa: 1.2 }, { vd: 14, b12: 4, se: 13, ed: 900, ch: 60 }, [['1 filet (120 g)', 120]]],
    ['crevette', 'Crevettes, cuites', 'poisson', 100, 21, 0.5, 1.2, { sel: 1.2 }, { se: 38, io: 40, b12: 1.5, ph: 240, ch: 150 }, [['10 crevettes (100 g)', 100]]],
    ['moules', 'Moules, cuites', 'poisson', 110, 17, 4, 2.5, { sel: 1 }, { fe: 5, b12: 20, se: 50, io: 100, ed: 700, ch: 50 }, [['1 portion (200 g)', 200]]],
    ['surimi', 'Surimi', 'poisson', 95, 9, 12, 1, { sel: 2 }, { ph: 150, ch: 25 }, [['1 bâtonnet (17 g)', 17]]],

    /* ------------------------------------------------------------ Œufs */
    ['oeuf', 'Œuf entier, cuit', 'oeuf', 145, 12.5, 0.7, 10, { sa: 3 }, { vd: 2, b12: 1.3, b2: 0.5, b9: 50, se: 30, ph: 200, io: 25, ch: 370 }, [['1 œuf (55 g)', 55], ['2 œufs (110 g)', 110]]],
    ['oeuf-blanc', "Blanc d'œuf", 'oeuf', 48, 10.9, 0.7, 0.2, {}, { k: 160, se: 20, b2: 0.44 }, [["1 blanc (33 g)", 33]]],
    ['oeuf-jaune', "Jaune d'œuf", 'oeuf', 330, 16, 0.6, 29, { sa: 9 }, { vd: 5.4, b12: 2, b9: 150, ca: 130, fe: 2.7, ch: 1090 }, [['1 jaune (17 g)', 17]]],

    /* -------------------------------------------------- Produits laitiers */
    ['lait-demi', 'Lait demi-écrémé', 'laitier', 46, 3.2, 4.8, 1.6, { su: 4.8, sa: 1 }, { ca: 115, b12: 0.4, b2: 0.17, io: 20, ph: 95, k: 150 }, [['1 verre (200 ml)', 200], ['1 bol (250 ml)', 250]]],
    ['lait-entier', 'Lait entier', 'laitier', 63, 3.2, 4.7, 3.6, { su: 4.7, sa: 2.2 }, { ca: 115, b12: 0.4, b2: 0.17, va: 35, ph: 95 }, [['1 verre (200 ml)', 200]]],
    ['yaourt-nature', 'Yaourt nature', 'laitier', 60, 4, 5, 3, { su: 5, sa: 1.9 }, { ca: 150, b12: 0.3, b2: 0.2, ph: 110 }, [['1 pot (125 g)', 125]]],
    ['skyr', 'Skyr / yaourt 0 %', 'laitier', 57, 10, 4, 0.2, { su: 4 }, { ca: 110, b12: 0.5, ph: 140 }, [['1 pot (150 g)', 150]]],
    ['fromage-blanc', 'Fromage blanc 3 %', 'laitier', 77, 7.5, 4, 3, { su: 4, sa: 2 }, { ca: 110, b12: 0.4, ph: 130 }, [['1 pot (100 g)', 100]]],
    ['petit-suisse', 'Petit-suisse 3,8 %', 'laitier', 90, 9, 3, 4, { sa: 2.6 }, { ca: 120, ph: 140 }, [['1 pot (60 g)', 60]]],
    ['emmental', 'Emmental', 'laitier', 380, 28, 0.5, 29, { sa: 19, sel: 0.7 }, { ca: 1000, ph: 650, zn: 4, b12: 2.2, va: 240 }, [['1 portion (30 g)', 30]]],
    ['comte', 'Comté', 'laitier', 410, 27, 0.5, 33, { sa: 21, sel: 0.8 }, { ca: 950, ph: 600, zn: 4, b12: 1.8 }, [['1 portion (30 g)', 30]]],
    ['mozzarella', 'Mozzarella', 'laitier', 280, 19, 1, 22, { sa: 13, sel: 1.2 }, { ca: 500, ph: 350, b12: 1.5 }, [['1 boule (125 g)', 125]]],
    ['camembert', 'Camembert', 'laitier', 290, 20, 0.5, 23, { sa: 15, sel: 1.7 }, { ca: 400, ph: 330, b12: 1.3, va: 230 }, [['1 portion (30 g)', 30]]],
    ['chevre', 'Fromage de chèvre frais', 'laitier', 270, 18, 2, 21, { sa: 14, sel: 1.2 }, { ca: 140, va: 180 }, [['1 portion (30 g)', 30]]],
    ['parmesan', 'Parmesan', 'laitier', 400, 36, 0, 28, { sa: 18, sel: 1.6 }, { ca: 1180, ph: 700, zn: 5, b12: 1.2 }, [['1 c. à soupe (10 g)', 10]]],
    ['beurre', 'Beurre doux', 'matiere-grasse', 750, 0.7, 0.6, 82, { sa: 52 }, { va: 700, vd: 1.2, ve: 2, ch: 215 }, [['1 noisette (10 g)', 10], ['1 c. à soupe (15 g)', 15]]],
    ['creme-30', 'Crème fraîche 30 %', 'laitier', 290, 2.3, 3, 30, { sa: 20 }, { ca: 75, va: 290, ch: 90 }, [['1 c. à soupe (15 g)', 15]]],
    ['creme-legere', 'Crème légère 15 %', 'laitier', 160, 2.8, 4, 15, { sa: 10 }, { ca: 90, ch: 45 }, [['1 c. à soupe (15 g)', 15]]],

    /* ------------------------------------------------------- Féculents */
    ['riz-blanc', 'Riz blanc, cuit', 'feculent', 130, 2.7, 28, 0.3, { fi: 0.4 }, { mg: 12, se: 8, mn: 0.4, ph: 45 }, [['1 portion (150 g)', 150], ['1 bol (250 g)', 250]]],
    ['riz-complet', 'Riz complet, cuit', 'feculent', 120, 2.6, 25, 1, { fi: 1.8 }, { mg: 44, mn: 1.1, se: 10, ph: 100, b3: 1.5 }, [['1 portion (150 g)', 150]]],
    ['pates', 'Pâtes, cuites', 'feculent', 150, 5.5, 30, 0.9, { fi: 1.8 }, { mg: 18, se: 26, mn: 0.3, b9: 18 }, [['1 portion (200 g)', 200], ['1 grosse portion (300 g)', 300]]],
    ['pates-completes', 'Pâtes complètes, cuites', 'feculent', 140, 6, 27, 1.2, { fi: 4 }, { mg: 42, mn: 1.1, se: 25, ph: 120 }, [['1 portion (200 g)', 200]]],
    ['pomme-de-terre', 'Pomme de terre, cuite', 'feculent', 85, 2, 18, 0.1, { fi: 1.8 }, { vc: 13, k: 420, b6: 0.3, mg: 22 }, [['1 pomme de terre (150 g)', 150]]],
    ['patate-douce', 'Patate douce, cuite', 'feculent', 90, 1.6, 20, 0.1, { fi: 3, su: 6 }, { va: 900, vc: 13, k: 470, mn: 0.5 }, [['1 patate douce (180 g)', 180]]],
    ['quinoa', 'Quinoa, cuit', 'feculent', 120, 4.4, 21, 1.9, { fi: 2.8 }, { mg: 64, fe: 1.5, ph: 150, mn: 0.6, b9: 42 }, [['1 portion (150 g)', 150]]],
    ['semoule', 'Semoule / couscous, cuit', 'feculent', 112, 3.8, 23, 0.2, { fi: 1.4 }, { se: 27, mg: 8, b9: 15 }, [['1 portion (180 g)', 180]]],
    ['boulgour', 'Boulgour, cuit', 'feculent', 110, 3.1, 24, 0.2, { fi: 4.5 }, { mg: 32, mn: 0.6, fe: 1 }, [['1 portion (180 g)', 180]]],
    ['avoine', 'Flocons d’avoine (crus)', 'cereale', 370, 13, 60, 7, { fi: 10 }, { mg: 140, fe: 4, mn: 4, zn: 3, ph: 410, b1: 0.5 }, [['1 portion (60 g)', 60], ['1 bol (80 g)', 80]]],
    ['muesli', 'Muesli sans sucre ajouté', 'cereale', 360, 10, 60, 7, { fi: 8, su: 10 }, { mg: 100, fe: 3.5, mn: 2.5 }, [['1 bol (60 g)', 60]]],
    ['cereales-choco', 'Céréales chocolatées', 'cereale', 390, 7, 75, 6, { fi: 4, su: 28, sel: 0.5 }, { fe: 8, b9: 200, b2: 1.2, ca: 300 }, [['1 bol (40 g)', 40]]],
    ['pain-complet', 'Pain complet', 'pain', 250, 9, 44, 2, { fi: 6, sel: 1.2 }, { mg: 75, fe: 2.5, mn: 2, b1: 0.3, b3: 4 }, [['1 tranche (40 g)', 40]]],
    ['baguette', 'Baguette / pain blanc', 'pain', 270, 8.5, 55, 1.3, { fi: 2.5, sel: 1.3 }, { se: 25, b1: 0.2, b9: 30 }, [['1/4 baguette (60 g)', 60], ['1 tranche (30 g)', 30]]],
    ['pain-de-mie', 'Pain de mie', 'pain', 280, 8, 50, 4, { fi: 3, su: 4, sel: 1.1 }, { ca: 110, fe: 2 }, [['1 tranche (28 g)', 28]]],
    ['wrap', 'Galette / wrap de blé', 'pain', 300, 8, 50, 7, { fi: 2.5, sel: 1.2 }, { fe: 2 }, [['1 wrap (60 g)', 60]]],
    ['biscotte', 'Biscotte', 'pain', 390, 12, 72, 5, { fi: 4, sel: 1.5 }, { fe: 2.5, b1: 0.3 }, [['1 biscotte (10 g)', 10]]],

    /* ----------------------------------------------------- Légumineuses */
    ['lentilles', 'Lentilles, cuites', 'legumineuse', 115, 9, 17, 0.4, { fi: 7.9 }, { fe: 3.3, b9: 180, mg: 36, k: 370, ph: 180, zn: 1.3, mn: 0.5 }, [['1 portion (200 g)', 200]]],
    ['pois-chiches', 'Pois chiches, cuits', 'legumineuse', 150, 8.5, 22, 2.6, { fi: 7 }, { fe: 2.5, b9: 170, mg: 48, k: 290, mn: 1 }, [['1 portion (180 g)', 180]]],
    ['haricots-rouges', 'Haricots rouges, cuits', 'legumineuse', 125, 8.7, 20, 0.5, { fi: 7.4 }, { fe: 2.2, b9: 130, mg: 45, k: 400 }, [['1 portion (180 g)', 180]]],
    ['haricots-blancs', 'Haricots blancs, cuits', 'legumineuse', 120, 8, 20, 0.5, { fi: 6.3 }, { fe: 2.4, ca: 60, mg: 50, k: 390 }, [['1 portion (180 g)', 180]]],
    ['pois-casses', 'Pois cassés, cuits', 'legumineuse', 120, 8, 20, 0.4, { fi: 8 }, { fe: 1.7, b9: 65, mg: 36, k: 360 }, [['1 portion (180 g)', 180]]],
    ['tofu', 'Tofu ferme', 'legumineuse', 145, 16, 2, 8.5, { fi: 1.5 }, { ca: 350, fe: 2.7, mg: 60, mn: 1, se: 17 }, [['1 portion (120 g)', 120]]],
    ['houmous', 'Houmous', 'legumineuse', 230, 7, 14, 16, { fi: 6, sel: 1 }, { fe: 2, b9: 60, mg: 40 }, [['1 c. à soupe (25 g)', 25]]],

    /* ---------------------------------------------------------- Légumes */
    ['brocoli', 'Brocoli, cuit', 'legume', 35, 2.8, 4, 0.4, { fi: 3.3 }, { vc: 65, vk: 140, b9: 60, ca: 45, k: 290, mg: 20 }, [['1 portion (150 g)', 150]]],
    ['epinards', 'Épinards, cuits', 'legume', 25, 3, 1.4, 0.4, { fi: 2.5 }, { fe: 2.2, vk: 490, b9: 120, mg: 60, ca: 130, va: 520, vc: 10 }, [['1 portion (200 g)', 200]]],
    ['carotte', 'Carotte, crue', 'legume', 36, 0.8, 7, 0.2, { fi: 2.8, su: 5 }, { va: 700, vc: 6, k: 290, vk: 13 }, [['1 carotte (80 g)', 80]]],
    ['tomate', 'Tomate', 'legume', 18, 0.8, 3, 0.2, { fi: 1.2, su: 2.6 }, { vc: 14, k: 240, va: 42, vk: 8 }, [['1 tomate (120 g)', 120]]],
    ['courgette', 'Courgette, cuite', 'legume', 18, 1.2, 2.3, 0.3, { fi: 1.4 }, { vc: 8, k: 200, b9: 20 }, [['1 courgette (200 g)', 200]]],
    ['haricots-verts', 'Haricots verts, cuits', 'legume', 30, 1.8, 4, 0.2, { fi: 3 }, { vk: 45, vc: 7, b9: 35, k: 180 }, [['1 portion (150 g)', 150]]],
    ['poivron', 'Poivron rouge', 'legume', 30, 1, 5, 0.3, { fi: 2, su: 4 }, { vc: 160, va: 160, b6: 0.3 }, [['1 poivron (150 g)', 150]]],
    ['salade', 'Salade verte', 'legume', 15, 1.3, 1.5, 0.2, { fi: 1.3 }, { vk: 120, b9: 40, va: 90 }, [['1 bol (50 g)', 50]]],
    ['champignon', 'Champignons de Paris', 'legume', 22, 3, 1, 0.3, { fi: 1.6 }, { b3: 3.6, b5: 1.5, se: 9, k: 320, vd: 0.2 }, [['1 portion (120 g)', 120]]],
    ['oignon', 'Oignon', 'legume', 40, 1.2, 8, 0.1, { fi: 1.7, su: 4 }, { vc: 7, b6: 0.12 }, [['1 oignon (100 g)', 100]]],
    ['chou-fleur', 'Chou-fleur, cuit', 'legume', 25, 1.8, 3, 0.3, { fi: 2.3 }, { vc: 45, vk: 14, b9: 45 }, [['1 portion (150 g)', 150]]],
    ['petits-pois', 'Petits pois, cuits', 'legume', 80, 5.4, 11, 0.4, { fi: 5 }, { vc: 14, b9: 60, fe: 1.5, mg: 33, k: 240 }, [['1 portion (150 g)', 150]]],
    ['avocat', 'Avocat', 'legume', 160, 2, 1.8, 15, { fi: 6.7, sa: 2.1 }, { k: 485, ve: 2.1, b9: 80, mg: 29, vk: 21 }, [['1/2 avocat (70 g)', 70], ['1 avocat (140 g)', 140]]],
    ['concombre', 'Concombre', 'legume', 12, 0.6, 1.8, 0.1, { fi: 0.7 }, { vk: 16, k: 150 }, [['1/2 concombre (150 g)', 150]]],
    ['aubergine', 'Aubergine, cuite', 'legume', 25, 0.8, 4, 0.2, { fi: 2.5 }, { k: 190, mn: 0.2 }, [['1 portion (150 g)', 150]]],
    ['poireau', 'Poireau, cuit', 'legume', 30, 1, 5, 0.3, { fi: 2.5 }, { vk: 30, b9: 30, mn: 0.3 }, [['1 portion (150 g)', 150]]],
    ['mais', 'Maïs doux, égoutté', 'legume', 95, 3, 17, 1.2, { fi: 2.5, su: 4 }, { b9: 40, mg: 25, k: 180 }, [['1 petite boîte (140 g)', 140]]],
    ['betterave', 'Betterave, cuite', 'legume', 45, 1.7, 8, 0.2, { fi: 2.5, su: 6.5 }, { b9: 80, k: 300, mn: 0.3 }, [['1 portion (100 g)', 100]]],

    /* ----------------------------------------------------------- Fruits */
    ['banane', 'Banane', 'fruit', 90, 1.1, 20, 0.3, { fi: 2.6, su: 15 }, { k: 360, b6: 0.37, mg: 27, vc: 9 }, [['1 banane (120 g)', 120]]],
    ['pomme', 'Pomme', 'fruit', 52, 0.3, 12, 0.2, { fi: 2.4, su: 10 }, { vc: 5, k: 110 }, [['1 pomme (150 g)', 150]]],
    ['orange', 'Orange', 'fruit', 47, 0.9, 9, 0.1, { fi: 2.4, su: 8.5 }, { vc: 53, b9: 30, ca: 40, k: 180 }, [['1 orange (150 g)', 150]]],
    ['clementine', 'Clémentine', 'fruit', 47, 0.9, 10, 0.2, { fi: 1.7, su: 9 }, { vc: 49, b9: 24 }, [['1 clémentine (70 g)', 70]]],
    ['fraise', 'Fraises', 'fruit', 33, 0.7, 6, 0.3, { fi: 2, su: 4.9 }, { vc: 59, mn: 0.4, b9: 24 }, [['1 bol (150 g)', 150]]],
    ['myrtille', 'Myrtilles', 'fruit', 57, 0.7, 12, 0.3, { fi: 2.4, su: 10 }, { vc: 10, vk: 19, mn: 0.3 }, [['1 bol (125 g)', 125]]],
    ['kiwi', 'Kiwi', 'fruit', 60, 1.1, 11, 0.5, { fi: 3, su: 9 }, { vc: 90, vk: 40, k: 310 }, [['1 kiwi (75 g)', 75]]],
    ['raisin', 'Raisin', 'fruit', 70, 0.7, 16, 0.2, { fi: 0.9, su: 16 }, { vk: 15, k: 190, vc: 4 }, [['1 grappe (150 g)', 150]]],
    ['poire', 'Poire', 'fruit', 57, 0.4, 13, 0.1, { fi: 3.1, su: 10 }, { vc: 4, k: 115 }, [['1 poire (170 g)', 170]]],
    ['mangue', 'Mangue', 'fruit', 60, 0.8, 14, 0.4, { fi: 1.6, su: 13 }, { vc: 36, va: 54, b9: 43 }, [['1/2 mangue (150 g)', 150]]],
    ['ananas', 'Ananas', 'fruit', 50, 0.5, 12, 0.1, { fi: 1.4, su: 10 }, { vc: 48, mn: 0.9 }, [['1 tranche (80 g)', 80]]],
    ['peche', 'Pêche', 'fruit', 39, 0.9, 8, 0.3, { fi: 1.5, su: 8 }, { vc: 6.6, k: 190 }, [['1 pêche (150 g)', 150]]],
    ['pasteque', 'Pastèque', 'fruit', 30, 0.6, 7, 0.2, { fi: 0.4, su: 6 }, { vc: 8, va: 28 }, [['1 tranche (200 g)', 200]]],
    ['datte', 'Dattes séchées', 'fruit', 280, 2.5, 66, 0.4, { fi: 7, su: 63 }, { k: 650, mg: 43, mn: 0.3 }, [['1 datte (8 g)', 8]]],
    ['abricot-sec', 'Abricots secs', 'fruit', 240, 3.4, 53, 0.5, { fi: 7, su: 47 }, { k: 1160, fe: 2.7, va: 180, ve: 4 }, [['1 abricot (8 g)', 8]]],
    ['compote', 'Compote de pommes sans sucre', 'fruit', 50, 0.3, 11, 0.1, { fi: 1.3, su: 10 }, { vc: 2 }, [['1 gourde (90 g)', 90]]],

    /* ------------------------------------------------------ Oléagineux */
    ['amande', 'Amandes', 'oleagineux', 600, 21, 7, 52, { fi: 12, sa: 4 }, { ca: 260, mg: 270, ve: 25, mn: 2.2, ph: 480, fe: 3.7, zn: 3.1, b2: 1.1 }, [['1 poignée (30 g)', 30], ['10 amandes (12 g)', 12]]],
    ['noix', 'Noix', 'oleagineux', 650, 15, 7, 65, { fi: 6.7, sa: 6 }, { mg: 160, o3: 9, ph: 350, mn: 3.4, cu: 1.6 }, [['1 poignée (30 g)', 30]]],
    ['noisette', 'Noisettes', 'oleagineux', 630, 15, 7, 61, { fi: 10, sa: 4.5 }, { ve: 15, mn: 6, mg: 160, cu: 1.7, b9: 110 }, [['1 poignée (30 g)', 30]]],
    ['cacahuete', 'Cacahuètes', 'oleagineux', 570, 26, 8, 48, { fi: 8.5, sa: 7 }, { b3: 12, mg: 170, ph: 380, ve: 8, b9: 110 }, [['1 poignée (30 g)', 30]]],
    ['beurre-cacahuete', 'Beurre de cacahuète', 'oleagineux', 600, 25, 12, 50, { fi: 6, su: 6, sa: 10, sel: 0.5 }, { b3: 13, mg: 160, ve: 9 }, [['1 c. à soupe (20 g)', 20]]],
    ['noix-cajou', 'Noix de cajou', 'oleagineux', 580, 18, 27, 44, { fi: 3.3, sa: 8 }, { mg: 290, zn: 5.8, fe: 6, cu: 2.2, ph: 590 }, [['1 poignée (30 g)', 30]]],
    ['pistache', 'Pistaches', 'oleagineux', 580, 20, 17, 45, { fi: 10, sa: 5.5 }, { b6: 1.7, k: 1000, ph: 490, ve: 2.3 }, [['1 poignée (30 g)', 30]]],
    ['chia', 'Graines de chia', 'oleagineux', 490, 17, 8, 31, { fi: 34, sa: 3.3 }, { o3: 18, ca: 630, mg: 335, ph: 860, fe: 7.7 }, [['1 c. à soupe (12 g)', 12]]],
    ['courge-graines', 'Graines de courge', 'oleagineux', 560, 30, 10, 49, { fi: 6, sa: 8.7 }, { mg: 550, zn: 7.5, fe: 8.8, ph: 1230, mn: 4.5 }, [['1 poignée (30 g)', 30]]],
    ['lin', 'Graines de lin moulues', 'oleagineux', 530, 18, 1.6, 42, { fi: 27, sa: 3.7 }, { o3: 22, mg: 390, ph: 640, mn: 2.5 }, [['1 c. à soupe (10 g)', 10]]],

    /* -------------------------------------------------- Matières grasses */
    ['huile-olive', "Huile d'olive", 'matiere-grasse', 900, 0, 0, 100, { sa: 14 }, { ve: 14, vk: 60 }, [['1 c. à soupe (10 g)', 10], ['1 c. à café (5 g)', 5]]],
    ['huile-colza', 'Huile de colza', 'matiere-grasse', 900, 0, 0, 100, { sa: 7 }, { o3: 9, ve: 18, vk: 71 }, [['1 c. à soupe (10 g)', 10]]],
    ['huile-tournesol', 'Huile de tournesol', 'matiere-grasse', 900, 0, 0, 100, { sa: 11 }, { ve: 41 }, [['1 c. à soupe (10 g)', 10]]],
    ['margarine', 'Margarine', 'matiere-grasse', 720, 0.2, 0.7, 80, { sa: 20, sel: 0.8 }, { ve: 10, va: 800, vd: 7.5 }, [['1 noisette (10 g)', 10]]],

    /* --------------------------------------------------------- Boissons */
    ['eau', 'Eau', 'boisson', 0, 0, 0, 0, {}, {}, [['1 verre (250 ml)', 250], ['1 bouteille (500 ml)', 500]]],
    ['cafe', 'Café noir sans sucre', 'boisson', 2, 0.2, 0, 0, {}, { k: 50, b3: 0.7 }, [['1 tasse (100 ml)', 100]]],
    ['the', 'Thé infusé', 'boisson', 1, 0, 0.2, 0, {}, { mn: 0.2 }, [['1 tasse (200 ml)', 200]]],
    ['jus-orange', "Jus d'orange", 'boisson', 45, 0.7, 10, 0.1, { su: 9 }, { vc: 40, b9: 25, k: 180 }, [['1 verre (200 ml)', 200]]],
    ['coca', 'Soda au cola', 'boisson', 42, 0, 10.6, 0, { su: 10.6 }, {}, [['1 canette (330 ml)', 330]]],
    ['coca-zero', 'Soda zéro sucre', 'boisson', 0.3, 0, 0, 0, {}, {}, [['1 canette (330 ml)', 330]]],
    ['biere', 'Bière 5 %', 'boisson', 43, 0.5, 3.6, 0, { su: 0.3 }, {}, [['1 demi (250 ml)', 250], ['1 pinte (500 ml)', 500]]],
    ['vin-rouge', 'Vin rouge', 'boisson', 85, 0.1, 2.6, 0, { su: 0.6 }, { k: 127 }, [['1 verre (125 ml)', 125]]],
    ['lait-amande', 'Boisson à l’amande sans sucre', 'boisson', 15, 0.5, 0.3, 1.2, {}, { ca: 120, ve: 6, vd: 1.5 }, [['1 verre (200 ml)', 200]]],

    /* ----------------------------------------------------- Sucré, snacks */
    ['chocolat-noir', 'Chocolat noir 70 %', 'sucre', 580, 8, 33, 42, { fi: 11, su: 29, sa: 25 }, { fe: 11, mg: 230, cu: 1.8, mn: 1.9, k: 715 }, [['1 carré (10 g)', 10], ['1/2 tablette (50 g)', 50]]],
    ['chocolat-lait', 'Chocolat au lait', 'sucre', 540, 7.5, 52, 32, { fi: 3, su: 50, sa: 19 }, { ca: 190, mg: 60, fe: 2.3 }, [['1 carré (10 g)', 10]]],
    ['pate-tartiner', 'Pâte à tartiner chocolat-noisette', 'sucre', 540, 6, 57, 31, { fi: 3, su: 56, sa: 11 }, { ca: 110, fe: 4 }, [['1 c. à soupe (20 g)', 20]]],
    ['miel', 'Miel', 'sucre', 320, 0.3, 80, 0, { su: 79 }, {}, [['1 c. à café (8 g)', 8]]],
    ['sucre', 'Sucre blanc', 'sucre', 400, 0, 100, 0, { su: 100 }, {}, [['1 morceau (5 g)', 5], ['1 c. à café (5 g)', 5]]],
    ['confiture', 'Confiture', 'sucre', 270, 0.4, 66, 0.1, { su: 60, fi: 1 }, {}, [['1 c. à café (15 g)', 15]]],
    ['biscuit-sec', 'Biscuit sec type petit-beurre', 'sucre', 450, 7, 73, 14, { su: 24, sa: 7, sel: 0.7 }, { fe: 2 }, [['1 biscuit (8 g)', 8]]],
    ['chips', 'Chips de pomme de terre', 'sucre', 540, 6, 50, 34, { fi: 4, sa: 3, sel: 1.3 }, { k: 1200, ve: 5 }, [['1 poignée (30 g)', 30], ['1 sachet (150 g)', 150]]],
    ['glace-vanille', 'Glace à la vanille', 'sucre', 200, 3.5, 24, 10, { su: 22, sa: 6 }, { ca: 120 }, [['1 boule (60 g)', 60]]],
    ['croissant', 'Croissant', 'pain', 400, 8, 42, 22, { su: 8, sa: 13, sel: 1 }, { fe: 1.5, va: 120 }, [['1 croissant (60 g)', 60]]],
    ['pain-chocolat', 'Pain au chocolat', 'pain', 420, 7, 45, 23, { su: 13, sa: 14, sel: 0.9 }, { fe: 1.8 }, [['1 pain au chocolat (70 g)', 70]]],

    /* ------------------------------------------------------- Plats, divers */
    ['pizza-margherita', 'Pizza margherita', 'plat', 250, 11, 30, 9, { fi: 2, sa: 4, sel: 1.3 }, { ca: 180, fe: 1.5 }, [['1 pizza (350 g)', 350], ['1 part (90 g)', 90]]],
    ['burger', 'Hamburger', 'plat', 250, 15, 20, 12, { fi: 1.5, sa: 5, sel: 1.2 }, { fe: 2.3, zn: 3 }, [['1 burger (200 g)', 200]]],
    ['frites', 'Frites au four', 'plat', 190, 3, 28, 7, { fi: 3, sa: 1, sel: 0.5 }, { k: 580, vc: 9 }, [['1 portion (150 g)', 150]]],
    ['pates-bolognaise', 'Pâtes à la bolognaise', 'plat', 130, 7, 16, 4, { fi: 1.5, sa: 1.5, sel: 0.6 }, { fe: 1.2, zn: 1.5 }, [['1 assiette (350 g)', 350]]],
    ['riz-cantonais', 'Riz cantonais', 'plat', 160, 6, 22, 5, { fi: 1, sel: 1 }, { se: 10 }, [['1 assiette (300 g)', 300]]],
    ['quiche-lorraine', 'Quiche lorraine', 'plat', 270, 10, 20, 17, { sa: 8, sel: 1.1 }, { ca: 140, ch: 90 }, [['1 part (150 g)', 150]]],
    ['salade-cesar', 'Salade César', 'plat', 180, 10, 6, 13, { fi: 1.5, sa: 3, sel: 1 }, { ca: 100, vk: 60 }, [['1 assiette (250 g)', 250]]],
    ['kebab', 'Kebab / sandwich grec', 'plat', 220, 15, 18, 10, { fi: 1.5, sa: 3.5, sel: 1.3 }, { fe: 2, zn: 3 }, [['1 kebab (350 g)', 350]]],
    ['sushi-saumon', 'Sushi au saumon', 'plat', 140, 6, 25, 2, { su: 3, sel: 0.9 }, { ed: 300, se: 10 }, [['6 pièces (180 g)', 180]]],
    ['soupe-legumes', 'Soupe de légumes', 'plat', 35, 1, 6, 0.8, { fi: 1.5, sel: 0.6 }, { k: 200, va: 200, vc: 5 }, [['1 bol (300 ml)', 300]]],
    ['ratatouille', 'Ratatouille', 'plat', 60, 1.2, 5, 3.8, { fi: 2.3, sel: 0.5 }, { vc: 25, k: 250, va: 60 }, [['1 portion (200 g)', 200]]],
    ['gratin-dauphinois', 'Gratin dauphinois', 'plat', 160, 3.5, 14, 10, { fi: 1.3, sa: 6, sel: 0.6 }, { ca: 90, k: 350 }, [['1 portion (200 g)', 200]]],
    ['omelette', 'Omelette nature', 'plat', 180, 12, 1, 14, { sa: 4, sel: 0.8 }, { vd: 1.8, b12: 1.1, ch: 350 }, [['1 omelette 2 œufs (120 g)', 120]]],

    /* ------------------------------------------------------- Compléments */
    ['whey', 'Whey protéine (poudre)', 'complement', 380, 80, 7, 5, { su: 4, sa: 2 }, { ca: 500, ph: 350, b12: 2, mg: 90 }, [['1 dose (30 g)', 30]]],
    ['barre-proteinee', 'Barre protéinée', 'complement', 350, 30, 35, 10, { fi: 8, su: 3, sa: 4, sel: 0.5 }, { ca: 300, fe: 3 }, [['1 barre (60 g)', 60]]],
    ['creatine', 'Créatine monohydrate', 'complement', 0, 0, 0, 0, {}, {}, [['1 dose (5 g)', 5]]]
  ];

  /* Complément de micronutriments pour les aliments les plus consommés.
     Séparé de la table principale pour la garder lisible : ce sont les
     valeurs secondaires (vitamines du groupe B, oligo-éléments) qui comptent
     surtout pour le bilan de la journée.                                    */
  var EXTRA = {
    'poulet-blanc':   { b5: 1.0, b1: 0.07, b2: 0.12, b9: 4, cu: 0.05, mn: 0.02, va: 9, ve: 0.3 },
    'poulet-cuisse':  { b5: 1.2, b1: 0.07, b2: 0.21, b9: 6, cu: 0.08, mg: 24, ve: 0.3 },
    'dinde-escalope': { b5: 0.9, b1: 0.06, b2: 0.15, b9: 7, cu: 0.05, mg: 28, ve: 0.1 },
    'boeuf-hache-5':  { b5: 0.6, b1: 0.05, b2: 0.19, b6: 0.4, b9: 8, cu: 0.08, ve: 0.4, mg: 22 },
    'boeuf-hache-15': { b5: 0.6, b1: 0.05, b2: 0.18, b6: 0.35, b9: 7, cu: 0.08, mg: 20, ph: 180, k: 290 },
    'boeuf-bavette':  { b5: 0.7, b1: 0.06, b2: 0.2, b6: 0.45, b9: 8, cu: 0.09, mg: 24, ph: 220, k: 330 },
    'porc-filet':     { b2: 0.3, b3: 8, b5: 0.9, b9: 3, cu: 0.07, mg: 28, k: 420, fe: 0.9 },
    'jambon-blanc':   { b2: 0.2, b3: 5, b5: 0.5, b6: 0.3, b9: 3, mg: 18, k: 320, fe: 0.8, ph: 230 },
    'agneau-cotelette': { b2: 0.25, b3: 6, b5: 0.6, b6: 0.13, mg: 22, k: 290, ph: 180, se: 25 },
    'oeuf':           { b5: 1.4, b1: 0.04, b6: 0.12, ve: 1.0, io: 24, zn: 1.3, fe: 1.8, mg: 11, k: 130, ca: 53, cu: 0.07 },
    'oeuf-blanc':     { b5: 0.19, b6: 0.01, b9: 4, mg: 11, ph: 15, ca: 7, k: 163 },
    'oeuf-jaune':     { b5: 3.0, b1: 0.17, b2: 0.53, b6: 0.35, ve: 2.6, zn: 2.3, ph: 390, se: 56, io: 60 },
    'lait-demi':      { b5: 0.35, b1: 0.04, b6: 0.04, b9: 5, va: 15, vd: 0.03, zn: 0.4, mg: 11, se: 2, cu: 0.01 },
    'lait-entier':    { b5: 0.37, b1: 0.04, b6: 0.04, b9: 5, vd: 0.05, zn: 0.4, mg: 11, se: 2, k: 150 },
    'yaourt-nature':  { b5: 0.4, b1: 0.04, b6: 0.04, b9: 7, va: 14, zn: 0.5, mg: 12, se: 2, k: 180 },
    'skyr':           { b5: 0.4, b2: 0.2, b6: 0.07, b9: 8, zn: 0.5, mg: 11, k: 150, se: 9 },
    'fromage-blanc':  { b5: 0.4, b2: 0.2, b6: 0.05, b9: 10, zn: 0.5, mg: 11, k: 130, se: 9, va: 25 },
    'petit-suisse':   { b5: 0.4, b2: 0.22, b9: 10, zn: 0.6, mg: 12, k: 140, se: 9, va: 30 },
    'emmental':       { b5: 0.4, b6: 0.08, b9: 10, mg: 35, k: 100, se: 12, cu: 0.04, io: 25 },
    'comte':          { b5: 0.4, b6: 0.08, b9: 9, mg: 32, k: 95, se: 12, va: 250, io: 25 },
    'mozzarella':     { b5: 0.3, b2: 0.28, b6: 0.04, b9: 8, mg: 20, k: 76, se: 17, va: 170, zn: 2.9 },
    'camembert':      { b5: 1.4, b2: 0.49, b6: 0.23, b9: 62, mg: 20, k: 187, se: 15, zn: 2.4 },
    'parmesan':       { b5: 0.45, b2: 0.33, b6: 0.09, b9: 7, mg: 44, k: 92, se: 22, va: 200 },
    'beurre':         { ca: 15, k: 24, se: 1, b2: 0.03 },
    'riz-blanc':      { b1: 0.02, b3: 0.4, b5: 0.4, b6: 0.05, cu: 0.07, zn: 0.5, k: 35, fe: 0.2, ca: 10, mn: 0.4 },
    'riz-complet':    { b1: 0.1, b3: 1.5, b5: 0.4, b6: 0.15, cu: 0.1, zn: 0.6, k: 86, fe: 0.5, ca: 10, b9: 4 },
    'pates':          { b1: 0.07, b3: 0.5, b5: 0.1, b6: 0.05, cu: 0.08, zn: 0.5, fe: 0.5, k: 44, ca: 7 },
    'pates-completes':{ b1: 0.13, b3: 1.3, b5: 0.2, b6: 0.1, cu: 0.2, zn: 1.1, fe: 1.1, k: 62, se: 15, b9: 7 },
    'pomme-de-terre': { b1: 0.08, b3: 1.1, b5: 0.5, b9: 10, cu: 0.15, mn: 0.14, ph: 50, fe: 0.3, zn: 0.3, ca: 8 },
    'patate-douce':   { b1: 0.06, b3: 0.5, b5: 0.8, b6: 0.2, b9: 6, cu: 0.15, ca: 30, fe: 0.6, ph: 45, ve: 0.7, vk: 1.8, mg: 25 },
    'quinoa':         { b1: 0.1, b2: 0.11, b3: 0.4, b5: 0.3, b6: 0.12, cu: 0.19, zn: 1.1, k: 172, se: 2.8 },
    'semoule':        { b1: 0.06, b3: 1, b5: 0.37, b6: 0.05, cu: 0.1, zn: 0.4, fe: 0.4, k: 58, mn: 0.3 },
    'boulgour':       { b1: 0.06, b3: 1, b5: 0.35, b6: 0.08, cu: 0.1, zn: 0.6, k: 68, ph: 73, ca: 10 },
    'avoine':         { b2: 0.15, b3: 1.1, b5: 1.1, b6: 0.1, b9: 32, cu: 0.4, se: 23, ca: 52, k: 360, ve: 0.4, vk: 2 },
    'muesli':         { b2: 0.2, b3: 2, b5: 0.9, b6: 0.2, b9: 40, cu: 0.5, se: 15, ca: 70, k: 390, ve: 1.5, b1: 0.4, zn: 2.5 },
    'pain-complet':   { b2: 0.17, b5: 0.6, b6: 0.2, b9: 42, cu: 0.3, se: 25, zn: 1.8, ca: 50, k: 230, ph: 200 },
    'baguette':       { b2: 0.15, b3: 3.5, b5: 0.4, b6: 0.08, cu: 0.15, zn: 0.8, ca: 25, k: 110, ph: 90, mg: 25, fe: 1.2 },
    'pain-de-mie':    { b1: 0.25, b2: 0.17, b3: 3, b5: 0.4, b6: 0.07, b9: 35, cu: 0.14, zn: 0.8, k: 120, mg: 22, ph: 95 },
    'lentilles':      { b1: 0.17, b2: 0.07, b3: 1.1, b5: 0.6, b6: 0.18, cu: 0.25, se: 3, ca: 19 },
    'pois-chiches':   { b1: 0.12, b2: 0.06, b3: 0.5, b5: 0.3, b6: 0.14, cu: 0.35, se: 4, ca: 49, ph: 168, zn: 1.5 },
    'haricots-rouges':{ b1: 0.16, b2: 0.06, b3: 0.6, b5: 0.2, b6: 0.12, cu: 0.24, ca: 28, ph: 142, zn: 1 },
    'haricots-blancs':{ b1: 0.15, b2: 0.06, b3: 0.5, b5: 0.24, b6: 0.12, cu: 0.21, ph: 135, zn: 1, b9: 80 },
    'pois-casses':    { b1: 0.19, b2: 0.06, b3: 0.9, b5: 0.6, b6: 0.05, cu: 0.18, ph: 99, zn: 1, ca: 14 },
    'tofu':           { b1: 0.08, b2: 0.05, b5: 0.1, b6: 0.07, b9: 19, cu: 0.19, zn: 1.6, ph: 190, k: 120, se: 9 },
    'brocoli':        { b1: 0.06, b2: 0.12, b3: 0.55, b5: 0.6, b6: 0.2, fe: 0.7, zn: 0.45, ph: 67, cu: 0.06, mn: 0.19, se: 1.6, va: 60 },
    'epinards':       { b1: 0.1, b2: 0.24, b3: 0.5, b5: 0.15, b6: 0.24, zn: 0.76, ph: 56, cu: 0.17, mn: 0.94, se: 1.5 },
    'carotte':        { b1: 0.07, b2: 0.06, b3: 1, b5: 0.27, b6: 0.14, b9: 19, fe: 0.3, mg: 12, ph: 35, zn: 0.24, cu: 0.05, mn: 0.14, ca: 33, ve: 0.66 },
    'tomate':         { b1: 0.04, b2: 0.02, b3: 0.6, b5: 0.09, b6: 0.08, b9: 15, fe: 0.3, mg: 11, ph: 24, cu: 0.06, mn: 0.11, ve: 0.54, ca: 10 },
    'courgette':      { b2: 0.09, b3: 0.45, b5: 0.2, b6: 0.16, b9: 24, fe: 0.4, mg: 17, ph: 38, mn: 0.18, ca: 18, va: 5, vk: 4, zn: 0.3 },
    'haricots-verts': { b1: 0.08, b2: 0.1, b3: 0.7, b5: 0.22, b6: 0.14, fe: 0.7, mg: 22, ph: 38, cu: 0.07, mn: 0.21, ca: 44, va: 35, zn: 0.25 },
    'poivron':        { b1: 0.05, b2: 0.08, b3: 0.98, b5: 0.3, b9: 46, fe: 0.4, mg: 12, ph: 26, k: 211, mn: 0.11, ve: 1.6, vk: 5 },
    'salade':         { fe: 0.9, mg: 13, ph: 29, ca: 36, mn: 0.25, b1: 0.07, b2: 0.08, b3: 0.37, b5: 0.14, b6: 0.09, vc: 9, k: 194, zn: 0.2 },
    'champignon':     { b1: 0.08, b2: 0.4, b6: 0.1, b9: 17, fe: 0.5, mg: 9, ph: 86, zn: 0.5, cu: 0.3, ca: 3 },
    'oignon':         { b2: 0.03, b3: 0.12, b5: 0.12, b9: 19, fe: 0.2, mg: 10, ph: 29, k: 146, ca: 23, mn: 0.13, b1: 0.05 },
    'chou-fleur':     { b1: 0.05, b2: 0.06, b3: 0.5, b5: 0.65, b6: 0.18, b9: 44, fe: 0.4, mg: 15, ph: 44, k: 299, ca: 22, mn: 0.16 },
    'petits-pois':    { b1: 0.26, b2: 0.1, b3: 1.7, b5: 0.1, b6: 0.1, cu: 0.17, mn: 0.4, ph: 99, zn: 1.2, ca: 25, va: 38 },
    'avocat':         { b1: 0.07, b2: 0.13, b3: 1.7, b5: 1.4, b6: 0.26, cu: 0.19, mn: 0.14, fe: 0.55, ph: 52, zn: 0.64, ca: 12, vc: 10 },
    'aubergine':      { b1: 0.04, b2: 0.04, b3: 0.6, b5: 0.28, b6: 0.08, b9: 14, fe: 0.25, mg: 11, ph: 15, ca: 6, mn: 0.11, vc: 1.3 },
    'poireau':        { b1: 0.06, b2: 0.03, b3: 0.4, b5: 0.14, b6: 0.23, b9: 64, fe: 2.1, mg: 28, ph: 35, k: 180, ca: 59, vc: 12 },
    'mais':           { b1: 0.09, b2: 0.06, b3: 1.3, b5: 0.6, b6: 0.1, fe: 0.4, ph: 77, zn: 0.5, ca: 4, vc: 5, ve: 0.1 },
    'betterave':      { b1: 0.03, b2: 0.04, b3: 0.33, b5: 0.15, b6: 0.07, fe: 0.8, mg: 23, ph: 40, ca: 16, vc: 4, zn: 0.35 },
    'banane':         { b1: 0.03, b2: 0.07, b3: 0.66, b5: 0.33, b9: 20, fe: 0.26, ph: 22, ca: 5, cu: 0.08, mn: 0.27, ve: 0.1, vk: 0.5 },
    'pomme':          { b1: 0.02, b2: 0.03, b3: 0.09, b5: 0.06, b6: 0.04, b9: 3, fe: 0.12, mg: 5, ph: 11, k: 107, ca: 6, cu: 0.03, mn: 0.04, ve: 0.18, vk: 2.2 },
    'orange':         { b1: 0.09, b2: 0.04, b3: 0.28, b5: 0.25, b6: 0.06, fe: 0.1, mg: 10, ph: 14, cu: 0.05, mn: 0.03, ve: 0.18 },
    'clementine':     { b1: 0.09, b2: 0.03, b3: 0.4, b5: 0.15, b6: 0.08, fe: 0.14, mg: 10, ph: 20, k: 177, ca: 30, ve: 0.2 },
    'fraise':         { b1: 0.02, b2: 0.02, b3: 0.39, b5: 0.13, b6: 0.05, fe: 0.41, mg: 13, ph: 24, k: 153, ca: 16, ve: 0.29, vk: 2.2 },
    'myrtille':       { b1: 0.04, b2: 0.04, b3: 0.42, b5: 0.12, b6: 0.05, b9: 6, fe: 0.28, mg: 6, ph: 12, k: 77, ca: 6, ve: 0.57 },
    'kiwi':           { b1: 0.03, b2: 0.03, b3: 0.34, b5: 0.18, b6: 0.06, b9: 25, fe: 0.31, mg: 17, ph: 34, ca: 34, ve: 1.5, cu: 0.13 },
    'raisin':         { b1: 0.07, b2: 0.07, b3: 0.19, b5: 0.05, b6: 0.09, b9: 2, fe: 0.36, mg: 7, ph: 20, ca: 10, cu: 0.13, mn: 0.07 },
    'poire':          { b1: 0.01, b2: 0.03, b3: 0.16, b5: 0.05, b6: 0.03, b9: 7, fe: 0.18, mg: 7, ph: 12, k: 116, ca: 9, cu: 0.08, vk: 4.4 },
    'mangue':         { b1: 0.03, b2: 0.04, b3: 0.67, b5: 0.2, b6: 0.12, fe: 0.16, mg: 10, ph: 14, k: 168, ca: 11, ve: 0.9, vk: 4.2, cu: 0.11 },
    'ananas':         { b1: 0.08, b2: 0.03, b3: 0.5, b5: 0.21, b6: 0.11, b9: 18, fe: 0.29, mg: 12, ph: 8, k: 109, ca: 13, cu: 0.11 },
    'peche':          { b1: 0.02, b2: 0.03, b3: 0.8, b5: 0.15, b6: 0.03, b9: 4, fe: 0.25, mg: 9, ph: 20, ca: 6, ve: 0.73, va: 16 },
    'pasteque':       { b1: 0.03, b2: 0.02, b3: 0.18, b5: 0.22, b6: 0.05, b9: 3, fe: 0.24, mg: 10, ph: 11, k: 112, ca: 7 },
    'datte':          { b1: 0.05, b2: 0.06, b3: 1.6, b5: 0.8, b6: 0.25, b9: 19, fe: 1.0, ph: 62, ca: 39, cu: 0.36, zn: 0.4 },
    'amande':         { b1: 0.21, b3: 3.6, b5: 0.47, b6: 0.14, b9: 44, k: 733, se: 4, cu: 1.0 },
    'noix':           { b1: 0.34, b2: 0.15, b3: 1.1, b5: 0.57, b6: 0.54, b9: 98, ca: 98, fe: 2.9, zn: 3.1, k: 441, se: 4.9, ve: 0.7 },
    'noisette':       { b1: 0.64, b2: 0.11, b3: 1.8, b5: 0.92, b6: 0.56, ca: 114, fe: 4.7, zn: 2.5, k: 680, se: 2.4, ph: 290 },
    'cacahuete':      { b1: 0.64, b2: 0.14, b5: 1.8, b6: 0.35, ca: 92, fe: 4.6, zn: 3.3, k: 705, se: 7.2, cu: 1.1, mn: 1.9 },
    'beurre-cacahuete': { b1: 0.15, b2: 0.11, b5: 1.1, b6: 0.44, b9: 92, ca: 49, fe: 1.9, zn: 2.9, k: 649, se: 5.3, ph: 335 },
    'noix-cajou':     { b1: 0.42, b2: 0.06, b3: 1.1, b5: 0.86, b6: 0.42, b9: 25, ca: 37, k: 660, se: 20, ve: 0.9, ph: 590 },
    'pistache':       { b1: 0.87, b2: 0.16, b3: 1.3, b5: 0.52, b9: 51, ca: 105, fe: 3.9, zn: 2.2, mg: 121, cu: 1.3, mn: 1.2 },
    'chia':           { b1: 0.62, b2: 0.17, b3: 8.8, zn: 4.6, cu: 0.92, mn: 2.7, se: 55, k: 407 },
    'courge-graines': { b1: 0.27, b2: 0.15, b3: 4.9, b5: 0.75, b6: 0.14, b9: 58, cu: 1.3, se: 9.4, k: 809, ca: 46 },
    'lin':            { b1: 1.64, b2: 0.16, b3: 3.1, b5: 0.99, b6: 0.47, b9: 87, ca: 255, fe: 5.7, zn: 4.3, cu: 1.2, k: 813, se: 25 },
    'saumon':         { b1: 0.23, b2: 0.15, b5: 1.6, b6: 0.6, b9: 26, ca: 15, fe: 0.34, mg: 29, zn: 0.43, cu: 0.05, io: 15, ve: 1.1 },
    'saumon-fume':    { b1: 0.2, b2: 0.14, b5: 1.4, b6: 0.5, b9: 20, ca: 11, fe: 0.85, mg: 18, zn: 0.3, k: 175, ph: 164 },
    'cabillaud':      { b1: 0.08, b2: 0.07, b3: 2.5, b5: 0.2, b6: 0.3, b9: 8, ca: 18, fe: 0.4, mg: 32, zn: 0.5, ve: 0.6 },
    'colin':          { b1: 0.06, b2: 0.09, b3: 2, b5: 0.3, b6: 0.3, b9: 5, ca: 20, fe: 0.3, mg: 30, zn: 0.5, ph: 220, k: 400 },
    'thon-naturel':   { b1: 0.03, b2: 0.1, b5: 0.3, b6: 0.4, b9: 4, ca: 14, fe: 1.3, mg: 30, zn: 0.7, ph: 220, k: 240 },
    'sardine-huile':  { b1: 0.08, b2: 0.23, b3: 5.2, b5: 0.64, b6: 0.17, b9: 10, mg: 39, zn: 1.3, k: 397, ph: 490, io: 30 },
    'maquereau':      { b1: 0.14, b2: 0.35, b3: 5.8, b5: 0.86, b6: 0.4, b9: 2, ca: 15, fe: 1.6, mg: 32, zn: 0.8, ph: 280, k: 370 },
    'truite':         { b1: 0.12, b2: 0.1, b3: 5, b5: 1.1, b6: 0.3, ca: 43, fe: 0.3, mg: 28, zn: 0.5, ph: 270, k: 400, io: 10 },
    'crevette':       { b1: 0.03, b2: 0.03, b3: 2.2, b5: 0.3, b6: 0.15, b9: 19, ca: 70, fe: 0.5, mg: 35, zn: 1.3, k: 180, cu: 0.26 },
    'moules':         { b1: 0.16, b2: 0.36, b3: 2.6, b5: 0.6, b6: 0.1, b9: 42, ca: 33, mg: 37, zn: 2.7, cu: 0.14, mn: 6.8, k: 268, ph: 285 },
    'chocolat-noir':  { b2: 0.09, b3: 1.1, b5: 0.42, b6: 0.04, b9: 3, ca: 73, zn: 3.3, se: 7, ph: 310, ve: 0.6 },
    'chocolat-lait':  { b2: 0.3, b3: 0.4, b5: 0.5, b6: 0.04, b9: 10, zn: 2.3, se: 5, ph: 210, k: 370, ve: 0.5 },
    'whey':           { b2: 0.8, b3: 2, b5: 1.5, b6: 0.3, b9: 20, zn: 2, se: 15, k: 500, fe: 1 },
    'frites':         { b1: 0.1, b2: 0.03, b3: 1.8, b5: 0.4, b6: 0.25, b9: 20, fe: 0.7, mg: 23, ph: 85, ca: 12, zn: 0.4, mn: 0.17 },
    'pizza-margherita': { b1: 0.2, b2: 0.2, b3: 2.5, b5: 0.4, b6: 0.08, b9: 40, mg: 22, zn: 1.2, ph: 180, k: 180, se: 17 },
    'omelette':       { b5: 1.3, b1: 0.04, b2: 0.4, b6: 0.12, b9: 40, ve: 1.3, io: 22, zn: 1.2, fe: 1.7, mg: 11, k: 130, ca: 50, se: 28, vd: 1.8 },
    'soupe-legumes':  { b1: 0.03, b2: 0.03, b3: 0.5, b5: 0.2, b6: 0.08, b9: 12, fe: 0.4, mg: 8, ph: 25, ca: 15, zn: 0.2 }
  };

  /* Correspondance entre les clés d'écriture et les champs OpenFoodFacts,
     avec le facteur de conversion vers les grammes pour 100 g. */
  var MAP = {
    ca: ['calcium', 1e-3], fe: ['iron', 1e-3], mg: ['magnesium', 1e-3], ph: ['phosphorus', 1e-3],
    k: ['potassium', 1e-3], zn: ['zinc', 1e-3], cu: ['copper', 1e-3], mn: ['manganese', 1e-3],
    se: ['selenium', 1e-6], io: ['iodine', 1e-6],
    va: ['vitamin-a', 1e-6], vd: ['vitamin-d', 1e-6], ve: ['vitamin-e', 1e-3],
    vk: ['phylloquinone', 1e-6], vc: ['vitamin-c', 1e-3],
    b1: ['vitamin-b1', 1e-3], b2: ['vitamin-b2', 1e-3], b3: ['vitamin-pp', 1e-3],
    b5: ['pantothenic-acid', 1e-3], b6: ['vitamin-b6', 1e-3],
    b9: ['vitamin-b9', 1e-6], b12: ['vitamin-b12', 1e-6],
    o3: ['alpha-linolenic-acid', 1], ed: ['@epa+dha', 1e-3], ch: ['cholesterol', 1e-3]
  };

  var CATEGORIES = {
    viande: 'Viandes', poisson: 'Poissons & fruits de mer', oeuf: 'Œufs',
    laitier: 'Produits laitiers', feculent: 'Féculents', cereale: 'Céréales',
    pain: 'Pains & viennoiseries', legumineuse: 'Légumineuses', legume: 'Légumes',
    fruit: 'Fruits', oleagineux: 'Oléagineux & graines', 'matiere-grasse': 'Matières grasses',
    boisson: 'Boissons', sucre: 'Sucré & snacks', plat: 'Plats préparés',
    complement: 'Compléments'
  };

  /** Convertit une ligne d'écriture en aliment exploitable par l'app. */
  function expand(row) {
    var extra = row[7] || {}, portions = row[9] || [];
    /* Les valeurs de la table principale priment sur le complément. */
    var micros = Object.assign({}, EXTRA[row[0]] || {}, row[8] || {});
    var n = {
      'energy-kcal': row[3],
      proteins: row[4],
      carbohydrates: row[5],
      fat: row[6]
    };
    /* Une valeur absente de la table reste absente : écrire 0 ferait croire
       à une mesure, et fausserait l'indicateur de couverture des données. */
    if (extra.fi != null) n.fiber = extra.fi;
    if (extra.su != null) n.sugars = extra.su;
    if (extra.sa != null) n['saturated-fat'] = extra.sa;
    if (extra.sel != null) { n.salt = extra.sel; n.sodium = extra.sel / 2.5; }
    /* Les aliments sans lipides n'ont pas d'acides gras saturés : c'est un
       vrai zéro, pas une donnée manquante. */
    if (n['saturated-fat'] == null && row[6] === 0) n['saturated-fat'] = 0;
    if (n.sugars == null && row[5] === 0) n.sugars = 0;
    for (var k in micros) {
      if (!MAP[k]) continue;
      n[MAP[k][0]] = micros[k] * MAP[k][1];
    }
    return {
      key: 'base:' + row[0],
      source: 'base',
      name: row[1],
      brand: '',
      category: row[2],
      unit: (row[2] === 'boisson') ? 'ml' : 'g',
      per100: n,
      portions: portions.map(function (p) { return { label: p[0], g: p[1] }; }),
      microQuality: Object.keys(micros).length >= 6 ? 'good' : (Object.keys(micros).length >= 1 ? 'partial' : 'none')
    };
  }

  var LIST = RAW.map(expand);
  var BY_KEY = {};
  LIST.forEach(function (f) { BY_KEY[f.key] = f; });

  /* Index de recherche sans accents, pour que « pate » trouve « pâtes ». */
  function fold(s) {
    return (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ');
  }
  LIST.forEach(function (f) { f._s = fold(f.name + ' ' + CATEGORIES[f.category]); });

  /** Recherche locale, triée par pertinence (début de mot > sous-chaîne). */
  function search(q, limit) {
    var terms = fold(q).split(/\s+/).filter(Boolean);
    if (!terms.length) return [];
    var out = [];
    LIST.forEach(function (f) {
      var score = 0, ok = true;
      terms.forEach(function (t) {
        var i = f._s.indexOf(t);
        if (i < 0) { ok = false; return; }
        score += (i === 0 || f._s[i - 1] === ' ') ? 10 : 3;
        if (f._s.indexOf(t + ' ') === 0) score += 5;
      });
      if (ok) out.push({ f: f, score: score - f.name.length * 0.02 });
    });
    out.sort(function (a, b) { return b.score - a.score; });
    return out.slice(0, limit || 40).map(function (o) { return o.f; });
  }

  global.FoodBase = { LIST: LIST, BY_KEY: BY_KEY, CATEGORIES: CATEGORIES, search: search, fold: fold };
})(window);
