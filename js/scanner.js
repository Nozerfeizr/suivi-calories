/* scanner.js — lecture de codes-barres par la caméra, via ZXing (embarqué).
   La caméra n'est demandée qu'au moment où l'utilisateur ouvre le scanner,
   et le flux est coupé dès la fermeture.                                   */
(function (global) {
  'use strict';

  var reader = null;
  var controls = null;
  var activeStream = null;

  function supported() {
    return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  }

  /* La bibliothèque de décodage pèse quelques centaines de kilo-octets :
     elle n'est téléchargée qu'à la première ouverture du scanner. */
  var libPromise = null;
  function loadLib() {
    if (global.ZXing) return Promise.resolve(true);
    if (libPromise) return libPromise;
    libPromise = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = 'vendor/zxing.min.js';
      s.async = true;
      s.onload = function () { resolve(true); };
      s.onerror = function () { libPromise = null; reject(new Error('Lecteur de codes-barres indisponible hors connexion.')); };
      document.head.appendChild(s);
    });
    return libPromise;
  }

  /** Formats utiles pour l'alimentaire : EAN-13, EAN-8, UPC-A, UPC-E. */
  function buildReader() {
    var Z = global.ZXing;
    var hints = new Map();
    hints.set(Z.DecodeHintType.POSSIBLE_FORMATS, [
      Z.BarcodeFormat.EAN_13, Z.BarcodeFormat.EAN_8,
      Z.BarcodeFormat.UPC_A, Z.BarcodeFormat.UPC_E,
      Z.BarcodeFormat.CODE_128
    ]);
    hints.set(Z.DecodeHintType.TRY_HARDER, true);
    return new Z.BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 120 });
  }

  /**
   * Démarre le scan.
   * @param videoEl élément <video> cible
   * @param onResult callback(code)  — appelé une seule fois par code trouvé
   * @param onError  callback(err)
   */
  function start(videoEl, onResult, onError) {
    if (!supported()) {
      onError(new Error("La caméra n'est pas disponible sur cet appareil ou ce navigateur."));
      return Promise.resolve();
    }
    return loadLib().then(function () { return startWithLib(videoEl, onResult, onError); },
                          function (e) { onError(e); });
  }

  function startWithLib(videoEl, onResult, onError) {
    stop();
    reader = buildReader();
    var lastCode = null, lastAt = 0;

    /* `environment` demande la caméra arrière ; Safari iOS l'exige pour le scan. */
    var constraints = {
      audio: false,
      video: {
        facingMode: { ideal: 'environment' },
        width: { ideal: 1280 },
        height: { ideal: 720 }
      }
    };

    return reader.decodeFromConstraints(constraints, videoEl, function (result, err) {
      if (result) {
        var text = result.getText();
        var now = Date.now();
        /* Anti-rebond : un même code relu dans la seconde est ignoré. */
        if (text === lastCode && now - lastAt < 1500) return;
        lastCode = text; lastAt = now;
        onResult(text);
      }
      /* NotFoundException est émise à chaque image sans code : on l'ignore. */
      if (err && err.name && err.name !== 'NotFoundException' && err.name !== 'ChecksumException'
          && err.name !== 'FormatException') {
        console.debug('scan', err.name);
      }
    }).then(function (c) {
      controls = c;
      activeStream = videoEl.srcObject || null;
      return c;
    }).catch(function (e) {
      var msg = "Impossible d'ouvrir la caméra.";
      if (e && (e.name === 'NotAllowedError' || e.name === 'SecurityError')) {
        msg = "Accès à la caméra refusé. Autorise-le dans Réglages → Safari → Caméra, puis recharge la page.";
      } else if (e && e.name === 'NotFoundError') {
        msg = "Aucune caméra détectée sur cet appareil.";
      } else if (location.protocol !== 'https:' && location.hostname !== 'localhost') {
        msg = "La caméra exige une connexion sécurisée (https).";
      }
      var err = new Error(msg);
      err.cause = e;
      onError(err);
    });
  }

  function stop() {
    try { if (controls && controls.stop) controls.stop(); } catch (e) {}
    try { if (reader && reader.reset) reader.reset(); } catch (e) {}
    try {
      if (activeStream) activeStream.getTracks().forEach(function (t) { t.stop(); });
    } catch (e) {}
    controls = null; reader = null; activeStream = null;
  }

  /** Active ou coupe la lampe, lorsque l'appareil le permet. */
  function setTorch(on) {
    if (!activeStream) return false;
    var track = activeStream.getVideoTracks()[0];
    if (!track || !track.getCapabilities) return false;
    var caps = track.getCapabilities();
    if (!caps.torch) return false;
    track.applyConstraints({ advanced: [{ torch: !!on }] });
    return true;
  }

  function hasTorch() {
    if (!activeStream) return false;
    var track = activeStream.getVideoTracks()[0];
    return !!(track && track.getCapabilities && track.getCapabilities().torch);
  }

  /** Décode un code-barres depuis une image (photo prise ou fichier choisi). */
  function decodeImage(file) {
    return loadLib().then(function () { return new Promise(function (resolve, reject) {
      var u = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        var r = buildReader();
        try {
          var res = r.decodeFromImageElement(img);
          Promise.resolve(res).then(function (x) {
            URL.revokeObjectURL(u);
            resolve(x.getText());
          }).catch(function () {
            URL.revokeObjectURL(u);
            reject(new Error('Aucun code-barres lisible sur cette image.'));
          });
        } catch (e) {
          URL.revokeObjectURL(u);
          reject(new Error('Aucun code-barres lisible sur cette image.'));
        }
      };
      img.onerror = function () { URL.revokeObjectURL(u); reject(new Error('Image illisible')); };
      img.src = u;
    }); });
  }

  global.Scanner = { supported: supported, start: start, stop: stop, setTorch: setTorch, hasTorch: hasTorch, decodeImage: decodeImage };
})(window);
