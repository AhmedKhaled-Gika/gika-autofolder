/* Gika Auto_Folder — online license + auto update.
   Runs only when Node.js is enabled in the CEP manifest. */
(function () {
  "use strict";
  if (typeof require === "undefined") { return; }

  var os = require("os");
  var fs = require("fs");
  var path = require("path");
  var https = require("https");
  var crypto = require("crypto");
  var Buffer = require("buffer").Buffer;
  var PUBLIC_KEY_PEM = "-----BEGIN PUBLIC KEY-----\nMCowBQYDK2VwAyEAlrh/1HKU+KlZV3dzTO3i3LdsgiH68vmeC3WhMpKxdI0=\n-----END PUBLIC KEY-----";
  var pubKey = null;
  try { pubKey = crypto.createPublicKey(PUBLIC_KEY_PEM); } catch (e) {}
  var cfg = (typeof GIKA_CONFIG !== "undefined") ? GIKA_CONFIG : null;
  if (!cfg) { return; }

  function base() {
    return "https://raw.githubusercontent.com/" + cfg.user + "/" + cfg.repo + "/" + cfg.branch + "/";
  }

  function machineIdFile() {
    var baseDir = process.env.APPDATA || os.homedir();
    return path.join(baseDir, "Gika Auto_Folder", "machine-id.txt");
  }

  function machineId() {
    try {
      var file = machineIdFile();
      if (fs.existsSync(file)) {
        var saved = String(fs.readFileSync(file, "utf8") || "").trim();
        if (saved) { return saved; }
      }
      try {
        var legacy = path.join(extensionDir(), "gika-machine-id.txt");
        if (legacy && fs.existsSync(legacy)) {
          var oldId = String(fs.readFileSync(legacy, "utf8") || "").trim();
          if (oldId) {
            try {
              var ldir = path.dirname(file);
              if (!fs.existsSync(ldir)) { fs.mkdirSync(ldir, { recursive: true }); }
              fs.writeFileSync(file, oldId, "utf8");
            } catch (eL) {}
            return oldId;
          }
        }
      } catch (e0) {}
      var raw = os.hostname() + "|" + os.platform() + "|" + os.arch() + "|" + Date.now() + "|" + Math.random();
      var h = 0;
      for (var j = 0; j < raw.length; j++) { h = ((h << 5) - h + raw.charCodeAt(j)) | 0; }
      var id = Math.abs(h).toString(36);
      try {
        var dir = path.dirname(file);
        if (!fs.existsSync(dir)) { fs.mkdirSync(dir, { recursive: true }); }
        fs.writeFileSync(file, id, "utf8");
      } catch (e2) {}
      return id;
    } catch (e) { return "unknown"; }
  }

  var mid = machineId();

  function httpGet(url, cb, tries) {
    tries = tries || 0;
    try {
      https.get(url, function (res) {
        if (res.statusCode !== 200) {
          res.resume();
          if (tries < 2) { httpGet(url, cb, tries + 1); } else { cb(""); }
          return;
        }
        var data = "";
        res.setEncoding("utf8");
        res.on("data", function (c) { data += c; });
        res.on("end", function () { cb(data); });
        res.on("error", function () { if (tries < 2) { httpGet(url, cb, tries + 1); } else { cb(""); } });
      }).on("error", function () { if (tries < 2) { httpGet(url, cb, tries + 1); } else { cb(""); } });
    } catch (e) { cb(""); }
  }

  /* ---------- offline signed license tokens ----------
     Token: GIKA.<base64url(machine|nonce|exp)>.<hmac-sha256 hex>
     Bound to one machine id; verified locally, no network needed. */
  function b64urlDecode(s) {
    s = String(s || "").replace(/-/g, "+").replace(/_/g, "/");
    while (s.length % 4) { s += "="; }
    return Buffer.from(s, "base64").toString("utf8");
  }

  function b64urlEncode(str) {
    return Buffer.from(str, "utf8").toString("base64")
      .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function b64urlDecodeBuf(s) {
    s = String(s || "").replace(/-/g, "+").replace(/_/g, "/");
    while (s.length % 4) { s += "="; }
    return Buffer.from(s, "base64");
  }

  function parseToken(token) {
    try {
      var parts = String(token || "").trim().split(".");
      if (parts.length !== 3 || parts[0] !== "GIKA2") { return null; }
      var f = b64urlDecode(parts[1]).split("|");
      if (f.length !== 4) { return null; }
      return { machine: f[0], licenseId: f[1], nonce: f[2], exp: parseInt(f[3], 10) || 0, body: parts[1], sig: parts[2] };
    } catch (e) { return null; }
  }

  function verifyToken(token) {
    var p = parseToken(token);
    if (!p) { return { ok: false, reason: "format" }; }
    if (p.machine !== mid) { return { ok: false, reason: "machine" }; }
    if (p.exp > 0 && Math.floor(Date.now() / 1000) > p.exp) { return { ok: false, reason: "expired" }; }
    var ok = false;
    try { ok = pubKey && crypto.verify(null, Buffer.from(p.body, "utf8"), pubKey, b64urlDecodeBuf(p.sig)); }
    catch (e) { ok = false; }
    if (!ok) { return { ok: false, reason: "sig" }; }
    return { ok: true, exp: p.exp, licenseId: p.licenseId };
  }

  function createTransferCode(licenseId, proofToken) {
    var obj = {
      licenseId: licenseId, oldMachine: mid,
      ts: Math.floor(Date.now() / 1000),
      nonce: crypto.randomBytes(8).toString("hex"),
      proof: proofToken || readStoredToken()
    };
    return "TRANSFER2." + b64urlEncode(JSON.stringify(obj));
  }

  function licenseFile() {
    return path.join(path.dirname(machineIdFile()), "license.txt");
  }

  function readStoredToken() {
    try {
      var p = licenseFile();
      if (fs.existsSync(p)) { return String(fs.readFileSync(p, "utf8") || "").trim(); }
    } catch (e) {}
    return "";
  }

  function saveStoredToken(token) {
    try {
      var p = licenseFile();
      var dir = path.dirname(p);
      if (!fs.existsSync(dir)) { fs.mkdirSync(dir, { recursive: true }); }
      fs.writeFileSync(p, String(token || "").trim(), "utf8");
      return true;
    } catch (e) { return false; }
  }

  function clearStoredToken() {
    try { fs.unlinkSync(licenseFile()); } catch (e) {}
    try { localStorage.removeItem("gika_license_token"); } catch (e2) {}
  }

  function fetchRegistry(cb) {
    httpGet(base() + "licenses.json?x=" + Date.now(), function (txt) {
      if (!txt) { cb(null); return; }
      try { cb(JSON.parse(txt)); } catch (e) { cb(null); }
    });
  }

  function showTransferDialog(code) {
    if (document.getElementById("transferOverlay")) {
      var ta0 = document.getElementById("transferCode");
      if (ta0) { ta0.value = code; }
      return;
    }
    var wrap = document.createElement("div");
    wrap.id = "transferOverlay";
    wrap.className = "overlay";
    wrap.style.zIndex = "60";
    wrap.innerHTML =
      '<div class="modal" style="max-width:400px;">' +
        '<div class="modal-head"><div><h2 style="margin:0;font-size:14px;">نقل الترخيص لجهاز تاني</h2>' +
        '<p class="mono" style="margin:3px 0 0;">تم إلغاء التفعيل من هذا الجهاز</p></div></div>' +
        '<div class="modal-body">' +
          '<p class="mono">ابعث كود النقل ده لصاحب التول. هو هيديلك كود تفعيل جديد للجهاز التاني (نفس المفتاح، كود مختلف).</p>' +
          '<textarea id="transferCode" rows="4" readonly style="font-family:Consolas,monospace;font-size:10px;word-break:break-all;">' + code + '</textarea>' +
        '</div>' +
        '<div class="modal-foot"><button id="transferClose" class="btn-primary" type="button">تمام</button></div>' +
      '</div>';
    document.body.appendChild(wrap);
    document.getElementById("transferClose").addEventListener("click", function () {
      if (wrap.parentNode) { wrap.parentNode.removeChild(wrap); }
    });
  }

  function showTransferConfirm(onConfirm) {
    if (document.getElementById("transferConfirmOverlay")) { return; }
    var wrap = document.createElement("div");
    wrap.id = "transferConfirmOverlay";
    wrap.className = "overlay";
    wrap.style.zIndex = "61";
    wrap.innerHTML =
      '<div class="modal" style="max-width:380px;">' +
        '<div class="modal-head"><div><h2 style="margin:0;font-size:14px;">نقل الترخيص لجهاز تاني؟</h2>' +
        '<p class="mono" style="margin:3px 0 0;">تحتاج اتصال بالإنترنت</p></div></div>' +
        '<div class="modal-body">' +
          '<p class="mono">لو كمّلت، التفعيل هيتلغي من الجهاز ده فورًا وهتحتاج كود نقل من صاحب التول عشان تفعّل الجهاز التاني بنفس الترخيص.</p>' +
          '<p class="mono" style="color:#FFB4AB;">متكملش لو حد طلب منك تعمل كده وانت مش متأكد إنه صاحب التول.</p>' +
        '</div>' +
        '<div class="modal-foot">' +
          '<button id="transferConfirmNo" type="button">إلغاء</button>' +
          '<button id="transferConfirmYes" class="btn-primary" type="button">أيوه، انقل</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(wrap);
    function close() { if (wrap.parentNode) { wrap.parentNode.removeChild(wrap); } }
    document.getElementById("transferConfirmNo").addEventListener("click", close);
    document.getElementById("transferConfirmYes").addEventListener("click", function () {
      close();
      onConfirm();
    });
  }

  function requestTransfer(done) {
    showTransferConfirm(function () { requestTransferNow(done); });
  }

  function requestTransferNow(done) {
    done = done || function () {};
    if (cfg.ownerMachine === mid) {
      logLine("جهاز المالك لا يحتاج نقل ترخيص.");
      done(false);
      return;
    }
    var stored = readStoredToken();
    var ver = stored ? verifyToken(stored) : { ok: false };
    if (!ver.ok) {
      logLine("مفيش ترخيص مفعّل على الجهاز ده.");
      showLicenseDialog();
      done(false);
      return;
    }
    logLine("جاري الاتصال بالنت لنقل الترخيص…");
    fetchRegistry(function (list) {
      if (!list) {
        logLine("لازم تكون متوصل بالنت عشان تنقل الترخيص لجهاز تاني.");
        done(false);
        return;
      }
      var entry = null;
      for (var i = 0; i < list.length; i++) {
        if (list[i].licenseId === ver.licenseId) { entry = list[i]; break; }
      }
      if (!entry || !entry.active || entry.machine !== mid) {
        logLine("الترخيص مش نشط على الجهاز ده في السجل.");
        done(false);
        return;
      }
      var code = createTransferCode(ver.licenseId);
      clearStoredToken();
      showTransferDialog(code);
      done(true);
    });
  }

  function checkRegistryOnline() {
    if (cfg.ownerMachine === mid) { return; }
    var stored = readStoredToken();
    if (!stored) { return; }
    var ver = verifyToken(stored);
    if (!ver.ok) { return; }
    fetchRegistry(function (list) {
      if (!list) { return; }
      for (var i = 0; i < list.length; i++) {
        if (list[i].licenseId !== ver.licenseId) { continue; }
        if (!list[i].active || list[i].machine !== mid) {
          clearStoredToken();
          logLine("الترخيص اتنقل لجهاز تاني.");
          showLicenseDialog();
        }
        return;
      }
    });
  }

  function extensionDir() {
    try {
      var ext = window.__adobe_cep__ && window.__adobe_cep__.getSystemPath
        ? decodeURI(window.__adobe_cep__.getSystemPath("extension")) : "";
      if (ext) { return ext; }
    } catch (e) {}
    return "";
  }

  function logLine(msg) {
    var el = document.getElementById("log");
    if (el) { el.textContent = msg; }
  }

  function copyText(txt, cb) {
    cb = cb || function () {};
    var done = false;
    try {
      var ta = document.createElement("textarea");
      ta.value = txt;
      ta.style.position = "fixed"; ta.style.left = "-9999px"; ta.style.top = "0";
      document.body.appendChild(ta);
      ta.focus(); ta.select();
      try { done = document.execCommand("copy"); } catch (e) {}
      document.body.removeChild(ta);
    } catch (e) {}
    if (done) { cb(true); return; }
    try {
      navigator.clipboard.writeText(txt).then(function () { cb(true); }, function () { cb(false); });
    } catch (e) { cb(false); }
  }
  window.GikaCopyText = copyText;

  /* ---------- license ---------- */
  function showLicenseDialog() {
    if (document.getElementById("licenseOverlay")) { return; }
    var wrap = document.createElement("div");
    wrap.id = "licenseOverlay";
    wrap.className = "overlay";
    wrap.style.zIndex = "60";
    wrap.innerHTML =
      '<div class="modal" style="max-width:380px;">' +
        '<div class="modal-head"><div><h2 style="margin:0;font-size:14px;">تفعيل Gika Auto_Folder</h2>' +
        '<p class="mono" style="margin:3px 0 0;">هذا الجهاز غير مرخّص</p></div></div>' +
        '<div class="modal-body">' +
          '<p class="mono" style="word-break:break-all;">معرّف الجهاز: <b id="licenseMachine">' + mid + '</b></p>' +
          '<button id="licenseCopyId" type="button">⧉ نسخ معرّف الجهاز</button>' +
          '<p class="mono">ابعث المعرّف لصاحب التول عشان يديك كود التفعيل.</p>' +
          '<textarea id="licenseKey" rows="3" placeholder="الصق كود التفعيل هنا…" style="font-family:Consolas,monospace;font-size:10px;word-break:break-all;"></textarea>' +
          '<p class="mono" id="licenseMsg" style="color:#FFB4AB;"></p>' +
        '</div>' +
        '<div class="modal-foot"><button id="licenseApply" class="btn-primary" type="button">تفعيل</button></div>' +
      '</div>';
    document.body.appendChild(wrap);
    document.getElementById("licenseCopyId").addEventListener("click", function () {
      copyText(mid, function (ok) {
        document.getElementById("licenseMsg").textContent =
          ok ? "اتنسخ معرّف الجهاز ✔" : "مش قادر أنسخ — انسخ المعرّف يدويًا";
      });
    });
    document.getElementById("licenseApply").addEventListener("click", function () {
      var key = (document.getElementById("licenseKey").value || "").trim();
      if (!key) { return; }
      var res = verifyToken(key);
      if (res.ok) {
        saveStoredToken(key);
        try { localStorage.setItem("gika_license_token", key); } catch (e2) {}
        if (wrap.parentNode) { wrap.parentNode.removeChild(wrap); }
        logLine("تم التفعيل ✔");
      } else {
        var msg = "الكود غير صحيح.";
        if (res.reason === "machine") { msg = "الكود ده معمول لجهاز تاني."; }
        if (res.reason === "expired") { msg = "الكود منتهي."; }
        if (res.reason === "format") { msg = "الصق كود التفعيل الكامل."; }
        document.getElementById("licenseMsg").textContent = msg;
      }
    });
  }

  function checkLicense() {
    if (cfg.ownerMachine === mid) { return; }
    var stored = readStoredToken();
    if (stored) {
      if (verifyToken(stored).ok) { return; }
    } else {
      try {
        var ls = localStorage.getItem("gika_license_token") || "";
        if (ls && verifyToken(ls).ok) { saveStoredToken(ls); return; }
      } catch (e) {}
    }
    showLicenseDialog();
  }

  /* ---------- auto update ---------- */
  function updateFiles(remoteVersion, done) {
    var dir = extensionDir();
    if (!dir) { done("ما لقيتش مسار الإضافة"); return; }
    var i = 0;
    function next() {
      if (i >= cfg.files.length) { done("OK"); return; }
      var entry = cfg.files[i++];
      var remote = (typeof entry === "string") ? entry : entry.from;
      var rel = (typeof entry === "string") ? entry : entry.to;
      httpGet(base() + remote, function (data) {
        if (data) {
          try {
            var target = path.join(dir, rel.replace(/\//g, path.sep));
            var parent = path.dirname(target);
            if (!fs.existsSync(parent)) { fs.mkdirSync(parent, { recursive: true }); }
            fs.writeFileSync(target, data, "utf8");
          } catch (e) {}
        }
        next();
      });
    }
    next();
  }

  function checkUpdate(cb) {
    function report(msg) { if (cb) { cb(msg); } else { logLine(msg); } }
    httpGet(base() + "version.json", function (txt) {
      var remote = "";
      try { remote = JSON.parse(txt).version || ""; } catch (e) {}
      if (!remote) { if (cb) { report("ما لقيتش ملف الإصدار على GitHub."); } return; }
      if (remote === cfg.version) { report("التول محدّث — الإصدار " + cfg.version); return; }
      report("فيه ابديت " + remote + " — جاري التحديث…");
      updateFiles(remote, function (res) {
        if (res === "OK") {
          report("اتعمل ابديت " + remote + " — أعد فتح البريمير عشان يتحمّل.");
        } else {
          report("الابديت فشل: " + res);
        }
      });
    });
  }

  window.GikaOnline = {
    machineId: mid, version: cfg.version, checkUpdate: checkUpdate,
    verifyToken: verifyToken, createTransferCode: createTransferCode,
    transferLicense: requestTransfer
  };
  setTimeout(function () { checkLicense(); checkUpdate(); }, 1200);
  setTimeout(checkRegistryOnline, 4000);
})();
