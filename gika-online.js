/* Gika Auto_Folder — online license + auto update.
   Runs only when Node.js is enabled in the CEP manifest. */
(function () {
  "use strict";
  if (typeof require === "undefined") { return; }

  var os = require("os");
  var fs = require("fs");
  var path = require("path");
  var https = require("https");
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

  function localLicenses() {
    try {
      var dir = extensionDir();
      if (!dir) { return []; }
      var p = path.join(dir, "licenses.json");
      if (fs.existsSync(p)) { return JSON.parse(fs.readFileSync(p, "utf8")); }
    } catch (e) {}
    return [];
  }

  function fetchLicenses(cb) {
    httpGet(base() + "licenses.json?x=" + Date.now(), function (txt) {
      if (!txt) { cb(localLicenses()); return; }
      try { cb(JSON.parse(txt)); } catch (e) { cb(localLicenses()); }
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
          '<p class="mono">ابعث المعرّف لصاحب التول عشان يديك كود التفعيل.</p>' +
          '<input id="licenseKey" type="text" placeholder="كود التفعيل…">' +
          '<p class="mono" id="licenseMsg" style="color:#FFB4AB;"></p>' +
        '</div>' +
        '<div class="modal-foot"><button id="licenseApply" class="btn-primary" type="button">تفعيل</button></div>' +
      '</div>';
    document.body.appendChild(wrap);
    document.getElementById("licenseApply").addEventListener("click", function () {
      var key = (document.getElementById("licenseKey").value || "").trim();
      if (!key) { return; }
      fetchLicenses(function (list) {
        var ok = false;
        for (var i = 0; i < list.length; i++) {
          if (list[i].machine === mid && list[i].key === key) { ok = true; break; }
        }
        if (ok) {
          try { localStorage.setItem("gika_license_key", key); localStorage.setItem("gika_license_machine", mid); } catch (e2) {}
          wrap.parentNode.removeChild(wrap);
          logLine("تم التفعيل ✔");
        } else {
          document.getElementById("licenseMsg").textContent = "الكود غير صحيح لهذا الجهاز.";
        }
      });
    });
  }

  function checkLicense() {
    if (cfg.ownerMachine === mid) { return; }
    var cachedKey = "";
    var cachedMachine = "";
    try {
      cachedKey = localStorage.getItem("gika_license_key") || "";
      cachedMachine = localStorage.getItem("gika_license_machine") || "";
    } catch (e) {}
    if (cachedKey && cachedMachine === mid) { return; }
    fetchLicenses(function (list) {
      var ok = false;
      for (var i = 0; i < list.length; i++) {
        if (list[i].machine === mid && list[i].key === cachedKey) { ok = true; break; }
      }
      if (!ok) { showLicenseDialog(); }
    });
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
      if (!remote) { report("ما لقيتش ملف الإصدار على GitHub."); return; }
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

  window.GikaOnline = { machineId: mid, version: cfg.version, checkUpdate: checkUpdate };
  setTimeout(function () { checkLicense(); checkUpdate(); }, 1200);
})();
