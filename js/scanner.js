/* scanner.js — lecture de codes-barres par la caméra, via @zxing/browser (embarqué).
   La caméra n'est demandée qu'à l'ouverture du scanner et le flux est coupé
   dès la fermeture. Le lecteur utilisé ne gère que les codes linéaires, ceux
   des emballages alimentaires : c'est plus rapide qu'un lecteur universel.  */
(function (global) {
  'use strict';

  var controls = null;
  var activeStream = null;

  function supported() {
    return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  }

  /* La bibliothèque pèse quelques centaines de kilo-octets : elle n'est
     téléchargée qu'à la première ouverture du scanner, puis mise en cache. */
  var libPromise = null;
  function loadLib() {
    if (global.ZXingBrowser) return Promise.resolve(global.ZXingBrowser);
    if (libPromise) return libPromise;
    libPromise = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = 'vendor/zxing-browser.min.js';
      s.async = true;
      s.onload = function () {
        if (global.ZXingBrowser) resolve(global.ZXingBrowser);
        else { libPromise = null; reject(new Error('Lecteur de codes-barres illisible.')); }
      };
      s.onerror = function () {
        libPromise = null;
        reject(new Error('Lecteur de codes-barres indisponible : connecte-toi une première fois pour le télécharger.'));
      };
      document.head.appendChild(s);
    });
    return libPromise;
  }

  function newReader(Z) {
    /* Lecteur 1D : EAN-13, EAN-8, UPC-A, UPC-E, Code 128, ITF… */
    return new Z.BrowserMultiFormatOneDReader(undefined, { delayBetweenScanAttempts: 100 });
  }

  /**
   * Démarre le scan en continu.
   * @param videoEl  élément <video> cible
   * @param onResult callback(code) — anti-rebond intégré
   * @param onError  callback(err)
   */
  function start(videoEl, onResult, onError) {
    if (!supported()) {
      onError(new Error("La caméra n'est pas disponible sur cet appareil ou ce navigateur."));
      return Promise.resolve();
    }
    return loadLib().then(function (Z) {
      stop();
      var reader = newReader(Z);
      var lastCode = null, lastAt = 0;

      /* `environment` demande la caméra arrière, indispensable pour viser
         un emballage ; une définition élevée aide à lire les petits codes. */
      var constraints = {
        audio: false,
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 }
        }
      };

      return reader.decodeFromConstraints(constraints, videoEl, function (result, err) {
        if (!result) return;
        var text = result.getText();
        var now = Date.now();
        if (text === lastCode && now - lastAt < 1500) return;
        lastCode = text; lastAt = now;
        onResult(text);
      }).then(function (c) {
        controls = c;
        activeStream = videoEl.srcObject || null;
        return c;
      });
    }).catch(function (e) {
      var msg = e && e.message ? e.message : "Impossible d'ouvrir la caméra.";
      if (e && (e.name === 'NotAllowedError' || e.name === 'SecurityError')) {
        msg = "Accès à la caméra refusé. Autorise-le dans Réglages → Safari → Caméra, puis recharge la page.";
      } else if (e && e.name === 'NotFoundError') {
        msg = "Aucune caméra détectée sur cet appareil.";
      } else if (e && e.name === 'NotReadableError') {
        msg = "La caméra est déjà utilisée par une autre application.";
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
    try { if (activeStream) activeStream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
    controls = null; activeStream = null;
  }

  /** Active ou coupe la lampe, lorsque l'appareil le permet. */
  function setTorch(on) {
    if (!activeStream) return false;
    var track = activeStream.getVideoTracks()[0];
    if (!track || !track.getCapabilities) return false;
    if (!track.getCapabilities().torch) return false;
    track.applyConstraints({ advanced: [{ torch: !!on }] });
    return true;
  }

  function hasTorch() {
    if (!activeStream) return false;
    var track = activeStream.getVideoTracks()[0];
    return !!(track && track.getCapabilities && track.getCapabilities().torch);
  }

  /** Décode un code-barres depuis une photo ou un fichier image. */
  function decodeImage(file) {
    return loadLib().then(function (Z) {
      var url = URL.createObjectURL(file);
      var reader = newReader(Z);
      return Promise.resolve(reader.decodeFromImageUrl(url))
        .then(function (res) { URL.revokeObjectURL(url); return res.getText(); })
        .catch(function () {
          URL.revokeObjectURL(url);
          throw new Error('Aucun code-barres lisible sur cette image. Rapproche-toi et évite les reflets.');
        });
    });
  }

  global.Scanner = { supported: supported, start: start, stop: stop,
                     setTorch: setTorch, hasTorch: hasTorch, decodeImage: decodeImage };
})(window);
