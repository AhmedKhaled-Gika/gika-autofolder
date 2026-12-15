/* ============================================================
   main.js - "Auto Folders" panel logic (CEP)
   ============================================================ */
(function () {
  "use strict";

  /* ================= عدّل أسماء الفولدرات من هنا ================= */
  var FOLDERS = [
    "Source",
    "Sound Design",
    "SRT",
    "Transition",
    "Footage",
    "Music",
    "TimeLine",
    "VoiceOver",
    "Nested",
    "Comp",
    "Adjustment"
  ];
  /* ============================================================== */

  var SEP = "\u0001";        // نفس الفاصل الموجود في host.jsx
  var FIELD = "\u0002";      // فاصل بيانات العنصر
  var POLL_MS = 4000;
  var KEY_AUTO = "af_auto_ask";
  var KEY_SKIP = "af_skipped_projects";

  var folderHints = [
    "صور، تصميم، وأصول عامة",
    "مؤثرات وأصوات قصيرة (أقل من 30ث)",
    "ملفات الترجمة SRT / ASS",
    "انتقالات و Wipe",
    "فيديو وملفات عامة",
    "موسيقى وأصوات طويلة (30ث+)",
    "Sequences الرئيسية",
    "تعليق صوتي / Voice over",
    "Sequences متداخلة",
    "ملفات After Effects",
    "Adjustment Layer وملفات File > New"
  ];

  function el(id) { return document.getElementById(id); }

  function icon(name, size) {
    var P = {
      folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
      film: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 5v14M17 5v14M3 10h4M3 14h4M17 10h4M17 14h4"/>',
      mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
      music: '<path d="M9 18V6l10-2v11"/><circle cx="6" cy="18" r="3"/><circle cx="16" cy="15" r="3"/>',
      image: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10" r="1.5"/><path d="M21 15l-5-5-7 7"/>',
      captions: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 10h4M7 14h7M15 14h2"/>',
      swap: '<path d="M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>',
      layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
      seq: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
      star: '<polygon points="12 3 14.5 8.5 20.5 9.3 16 13.5 17.2 19.5 12 16.7 6.8 19.5 8 13.5 3.5 9.3 9.5 8.5"/>',
      pin: '<path d="M12 21s-7-5.5-7-11a7 7 0 0 1 14 0c0 5.5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
      audio: '<path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4"/>',
      doc: '<path d="M6 2h8l4 4v16H6z"/><path d="M14 2v4h4"/>',
      play: '<polygon points="6 4 20 12 6 20" fill="currentColor" stroke="none"/>',
      pause: '<rect x="6" y="4" width="4" height="16" fill="currentColor" stroke="none"/><rect x="14" y="4" width="4" height="16" fill="currentColor" stroke="none"/>',
      prev: '<rect x="4" y="5" width="2.5" height="14" fill="currentColor" stroke="none"/><polygon points="19 5 9 12 19 19" fill="currentColor" stroke="none"/>',
      next: '<rect x="17.5" y="5" width="2.5" height="14" fill="currentColor" stroke="none"/><polygon points="5 5 15 12 5 19" fill="currentColor" stroke="none"/>',
      check: '<path d="M4 12.5l5 5L20 6.5"/>'
    };
    var s = size || 15;
    return '<svg class="ic-svg" width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
           (P[name] || P.folder) + '</svg>';
  }
  function showOverlay(node) { if (node) { node.classList.remove("hidden"); } }
  function hideOverlay(node) { if (node) { node.classList.add("hidden"); } }

  var tabMain        = document.getElementById("tabMain");
  var tabBrowse      = document.getElementById("tabBrowse");
  var mainTab        = document.getElementById("mainTab");
  var browseTab      = document.getElementById("browseTab");
  var browseSelect   = document.getElementById("browseFolderSelect");
  var browseList     = document.getElementById("browseFileList");
  var browsePreview  = document.getElementById("browsePreview");

  tabMain.addEventListener("click", function () {
    mainTab.hidden = false;
    browseTab.hidden = true;
    tabMain.className = "tab active";
    tabBrowse.className = "tab";
  });
  tabBrowse.addEventListener("click", function () {
    mainTab.hidden = true;
    browseTab.hidden = false;
    tabMain.className = "tab";
    tabBrowse.className = "tab active";
    fillBrowseSelect();
  });

  var statusEl       = document.getElementById("status");
  var logEl          = document.getElementById("log");
  var folderOverlay  = document.getElementById("folderOverlay");
  var folderGrid     = document.getElementById("folderGrid");
  var folderCount    = document.getElementById("folderCount");
  var folderSelected = document.getElementById("folderSelected");
  var autoAsk        = document.getElementById("autoAsk");

  var pickOverlay  = document.getElementById("pickOverlay");
  var pickList     = document.getElementById("pickList");
  var pickSearch   = document.getElementById("pickSearch");
  var pickTitle    = document.getElementById("pickTitle");
  var pickSub      = document.getElementById("pickSub");
  var pickIcon     = document.getElementById("pickIcon");
  var pickCount    = document.getElementById("pickCount");
  var pickSelected = document.getElementById("pickSelected");
  var pickNext     = document.getElementById("pickNext");
  var pickBack     = document.getElementById("pickBack");
  var stepsEl      = document.getElementById("steps");
  var askOverlay   = document.getElementById("askOverlay");
  var scanChips    = document.getElementById("scanChips");

  var csInterface = new CSInterface();
  var skipped = load(KEY_SKIP, {});

  function load(k, def) {
    try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : def; }
    catch (e) { return def; }
  }
  function save(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {}
  }
  function log(m) { logEl.textContent = m; }
  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }
  function escAttr(s) { return esc(s).replace(/"/g, "&quot;"); }
  function es(script, cb) {
    try {
      csInterface.evalScript(script, cb || function () {});
    } catch (e) {
      statusEl.innerHTML =
        '<span class="err">مش قادر أوصل للبريمير — اتأكد إن البانل مفتوح جوه البريمير نفسه.</span>';
    }
  }

  /* ---------- الوضع التلقائي ---------- */
  autoAsk.checked = load(KEY_AUTO, true);
  function syncAskSwitch() {
    var sw = document.getElementById("autoAskSwitch");
    var st = document.getElementById("autoAskState");
    if (sw) { sw.className = autoAsk.checked ? "switch on" : "switch"; }
    if (st) { st.textContent = autoAsk.checked ? "مفعّل" : "معطّل"; }
  }
  document.getElementById("autoAskSwitch").addEventListener("click", function () {
    autoAsk.checked = !autoAsk.checked;
    save(KEY_AUTO, autoAsk.checked);
    syncAskSwitch();
    log(autoAsk.checked ? "السؤال التلقائي مفعّل" : "السؤال التلقائي معطّل");
  });
  autoAsk.addEventListener("change", syncAskSwitch);
  syncAskSwitch();

  document.getElementById("checkUpdateBtn").addEventListener("click", function () {
    var btn = this;
    btn.classList.add("busy");
    log("جاري البحث عن آخر تحديث للتول…");
    if (!window.GikaOnline || !window.GikaOnline.checkUpdate) {
      btn.classList.remove("busy");
      log("نظام التحديث غير متاح في هذه النسخة.");
      return;
    }
    window.GikaOnline.checkUpdate(function (msg) {
      btn.classList.remove("busy");
      log(msg);
    });
  });

  document.getElementById("copyMachineBtn").addEventListener("click", function () {
    var mid = (window.GikaOnline && window.GikaOnline.machineId) || "";
    if (!mid) { log("معرّف الجهاز غير متاح."); return; }
    function done(ok) {
      log(ok ? "اتنسخ معرّف الجهاز ✔" : "انسخ المعرّف يدويًا: " + mid);
    }
    if (window.GikaCopyText) { window.GikaCopyText(mid, done); }
    else {
      try {
        var ta = document.createElement("textarea");
        ta.value = mid; ta.style.position = "fixed"; ta.style.left = "-9999px";
        document.body.appendChild(ta); ta.focus(); ta.select();
        var ok = document.execCommand("copy");
        document.body.removeChild(ta);
        done(ok);
      } catch (e) { done(false); }
    }
  });

  document.getElementById("transferTopBtn").addEventListener("click", function () {
    if (!window.GikaOnline || !window.GikaOnline.transferLicense) {
      log("نقل الترخيص غير متاح في هذه النسخة.");
      return;
    }
    window.GikaOnline.transferLicense();
  });

  document.getElementById("refreshPanelBtn").addEventListener("click", function () {
    var btn = this;
    btn.classList.add("busy");
    setTimeout(function () { btn.classList.remove("busy"); }, 700);
    connect();
    pollFolders();
    log("تم تحديث الحالة.");
  });

  document.getElementById("newFolderCloseX").addEventListener("click", function () {
    hideOverlay(el("newFolderOverlay"));
  });

  /* ---------- مراقبة المشروع ---------- */
  function handleInfo(res) {
    if (!res) return;
    if (res === "EvalScript error.") {
      if (!handleInfo._errShown) {
        statusEl.innerHTML = '<span class="err">سكربت البريمير مش متحمّل — أعد فتح البريمير (Restart-Premiere-Clean.bat)</span>';
        handleInfo._errShown = true;
      }
      return;
    }
    handleInfo._errShown = false;
    if (res.indexOf("ERR:") === 0) { log(res); return; }
    if (res === "NONE") { statusEl.textContent = "مفيش مشروع مفتوح."; return; }

    var parts = res.split("|");
    if (parts.length < 3) return;
    var name = parts[0];
    var path = parts[1];
    var count = parseInt(parts[2], 10);
    var empty = (count === 0);

    var statusHtml =
      "المشروع: <b>" + esc(name) + "</b><br>" +
      (empty
        ? '<span class="ok">فاضي وجاهز — ممكن نعمل الفولدرات</span>'
        : "فيه " + count + " عنصر جوه البانل");
    if (statusHtml !== handleInfo._lastHtml) {
      statusEl.innerHTML = statusHtml;
      handleInfo._lastHtml = statusHtml;
    }

    var identity = name + "|" + path;
    if (empty && autoAsk.checked && !skipped[identity]) {
      openAsk(identity);
    }
  }

  /* ---------- نافذة إنشاء الفولدرات (منظمة واختيارية) ---------- */
  function openFolderDialog(identity) {
    var html = "";
    for (var i = 0; i < FOLDERS.length; i++) {
      html += '<label class="fcard picked">' +
                '<input type="checkbox" class="folderChk" data-i="' + i + '" checked>' +
                '<span class="fnum">' + (i + 1) + '</span>' +
                '<span class="finfo">' +
                  '<span class="fname2">' + esc(FOLDERS[i]) + '</span>' +
                  '<span class="fhint">' + esc(folderHints[i] || "") + '</span>' +
                '</span>' +
              '</label>';
    }
    folderGrid.innerHTML = html;
    folderOverlay.dataset.identity = identity || "";
    folderCount.textContent = FOLDERS.length + " فولدر";
    updateFolderCount();
    showOverlay(folderOverlay);
  }

  function updateFolderCount() {
    var boxes = folderGrid.querySelectorAll(".folderChk");
    var n = 0;
    for (var i = 0; i < boxes.length; i++) { if (boxes[i].checked) { n++; } }
    folderSelected.textContent = n + " مختار";
  }

  folderGrid.addEventListener("change", function (e) {
    var t = e.target;
    if (!t.classList || !t.classList.contains("folderChk")) { return; }
    t.parentNode.classList.toggle("picked", t.checked);
    updateFolderCount();
  });

  function setAllFolders(v) {
    var boxes = folderGrid.querySelectorAll(".folderChk");
    for (var i = 0; i < boxes.length; i++) {
      boxes[i].checked = v;
      var card = boxes[i].parentNode;
      while (card && !card.classList.contains("fcard")) { card = card.parentNode; }
      if (card) { card.classList.toggle("picked", v); }
    }
    updateFolderCount();
  }
  document.getElementById("folderAll").addEventListener("click", function () { setAllFolders(true); });
  document.getElementById("folderNone").addEventListener("click", function () { setAllFolders(false); });

  function markSkipped() {
    var identity = folderOverlay.dataset.identity;
    if (identity) { skipped[identity] = true; save(KEY_SKIP, skipped); }
    hideOverlay(folderOverlay);
  }

  function openAsk(identity) {
    openFolderDialog(identity);
  }

  function runCreateBins(names) {
    es('AFP_createBins("' + names.join(SEP) + '")', function (res) {
      if (res && res.indexOf("OK:") === 0) {
        log("تم إنشاء " + res.substring(3) + " فولدر ✔");
      } else {
        log("حصلت مشكلة: " + res);
      }
    });
  }

  document.getElementById("folderApply").addEventListener("click", function () {
    var names = [];
    var boxes = folderGrid.querySelectorAll(".folderChk");
    for (var i = 0; i < boxes.length; i++) {
      if (boxes[i].checked) { names.push(FOLDERS[parseInt(boxes[i].getAttribute("data-i"), 10)]); }
    }
    markSkipped();
    if (names.length) { runCreateBins(names); } else { log("مفيش فولدرات مختارة."); }
  });

  document.getElementById("folderCancel").addEventListener("click", function () {
    var wasAuto = !!folderOverlay.dataset.identity;
    markSkipped();
    log(wasAuto ? "تمام — مش هسألك على المشروع ده تاني." : "اتلغى إنشاء الفولدرات.");
  });

  document.getElementById("createNow").addEventListener("click", function () {
    openFolderDialog("");
  });

  /* ============================================================
     معالج اختيار Source / VoiceOver — خطوتين منفصلتين
     ============================================================ */
  var AUDIO_EXTS = ["wav", "mp3", "aac", "m4a", "aif", "aiff", "flac", "ogg", "opus"];
  var orderItems = [];
  var pickSteps = [];
  var pickStep = 0;
  var pickTarget = "";   // اختيار يدوي لفولدر واحد: Source / VoiceOver / Transition
  var selections = { source: {}, vo: {}, transition: {}, custom: {} };
  var detected = { audio: 0, video: 0, total: 0 };

  function activeKey() { return pickSteps[pickStep]; }

  function handleScanResult(res) {
    if (!res) { log("مفيش رد من البريمير."); return; }
    if (res.indexOf("ERR:") === 0 || res === "NOPROJECT") { log("حصلت مشكلة: " + res); return; }

    orderItems = [];
    if (res !== "") {
      var chunks = res.split(SEP);
      for (var i = 0; i < chunks.length; i++) {
        var f = chunks[i].split(FIELD);
        if (f.length < 2) { continue; }
        var nm = f[0];
        var auto = f[1];
        var dur = parseFloat(f[2]);
        try { nm = decodeURIComponent(nm); } catch (e) {}
        try { auto = decodeURIComponent(auto); } catch (e2) {}
        orderItems.push({
          name: nm,
          auto: auto,
          dur: isNaN(dur) ? -1 : dur,
          ext: (f[3] || "").toLowerCase(),
          where: f[4] ? decodeURIComponent(f[4]) : ""
        });
      }
    }

    detected = { audio: 0, video: 0, total: orderItems.length };
    for (var j = 0; j < orderItems.length; j++) {
      if (AUDIO_EXTS.indexOf(orderItems[j].ext) >= 0) { detected.audio++; }
      else { detected.video++; }
    }

    var chips = '<span class="chip">' + detected.total + ' ملف</span>';
    if (detected.audio) { chips += '<span class="chip audio">🎙 ' + detected.audio + ' صوت</span>'; }
    if (detected.video) { chips += '<span class="chip video">🎬 ' + detected.video + ' فيديو/صور</span>'; }
    scanChips.innerHTML = chips;

    showOverlay(askOverlay);
  }

  // بيقرر تلقائيًا أنهي خطوات لازم تظهر حسب نوع الملفات الموجودة
  function startWizard() {
    pickSteps = [];
    if (detected.video > 0) { pickSteps.push("source"); }
    if (detected.audio > 0) { pickSteps.push("vo"); }
    if (!pickSteps.length) { runSort([], []); return; }

    selections = { source: {}, vo: {}, transition: {}, custom: {} };
    pickStep = 0;
    pickSearch.value = "";
    renderPick();
    showOverlay(pickOverlay);
  }

  function stepLabel(key) {
    if (key === "custom") { return pickTarget || "فولدر جديد"; }
    return key === "source" ? "Source" : (key === "transition" ? "Transition" : "VoiceOver");
  }

  function renderPick() {
    var key = activeKey();
    if (!selections[key]) { selections[key] = {}; }
    var isSource = (key === "source");
    var isTransition = (key === "transition");
    var isLast = (pickStep === pickSteps.length - 1);
    pickOverlay.className = "overlay " + ((isSource && !pickTarget) ? "mode-source" : "mode-vo");
    showOverlay(pickOverlay);

    pickIcon.textContent = activeKey() === "custom" ? "✚" :
                           (isSource ? "◈" : (isTransition ? "⇄" : "🎙"));
    pickTitle.textContent = "ملفات " + stepLabel(key);
    if (pickTarget) {
      pickSub.textContent = "اختار الملفات اللي عايزها تروح " +
        stepLabel(key) + " — والباقي مايتحركش من مكانه";
    } else {
      pickSub.textContent = isSource
        ? "ملفات فيديو/صور — اختار اللي عايزها تروح Source والباقي Footage"
        : "ملفات صوت — اختار اللي عايزه يروح VoiceOver والباقي حسب المدة";
    }

    var stepsHtml = "";
    for (var s = 0; s < pickSteps.length; s++) {
      var sk = pickSteps[s];
      var cls = "step" + (s === pickStep ? " active" : (s < pickStep ? " done" : ""));
      stepsHtml += '<span class="' + cls + '">' + (s + 1) + ' · ' + stepLabel(sk) + '</span>';
      if (s < pickSteps.length - 1) { stepsHtml += '<span class="step-line"></span>'; }
    }
    stepsEl.innerHTML = stepsHtml;

    var nextKey = pickSteps[pickStep + 1];
    pickNext.textContent = isLast
      ? (pickTarget ? "انقل المختار ✔" : "اعمل الترتيب ✔")
      : ("التالي: " + stepLabel(nextKey) + " ←");
    pickBack.textContent = pickTarget ? "إلغاء" : ((pickStep === 0) ? "رجوع للسؤال" : "رجوع");

    var q = (pickSearch.value || "").trim().toLowerCase();
    var html = "";
    var visible = 0;

    for (var i = 0; i < orderItems.length; i++) {
      var it = orderItems[i];
      if (q && it.name.toLowerCase().indexOf(q) < 0) { continue; }
      visible++;
      var checked = selections[key][it.name] ? true : false;
      var ext = (it.ext || "FILE").toUpperCase();
      var meta = esc(it.auto) + (it.dur >= 0 ? " · " + Math.round(it.dur) + "ث" : "") +
                 (it.where && it.where !== "Root" ? " · من: " + esc(it.where) : "");
      html += '<label class="frow' + (checked ? " picked" : "") + '">' +
                '<input type="checkbox" class="pickChk" data-i="' + i + '"' + (checked ? " checked" : "") + '>' +
                '<span class="fext">' + esc(ext) + '</span>' +
                '<span class="fbody">' +
                  '<span class="fname">' + esc(it.name) + '</span>' +
                  '<span class="fmeta">' + meta + '</span>' +
                '</span>' +
              '</label>';
    }

    pickList.innerHTML = html || '<div class="empty">مفيش ملفات مطابقة للبحث.</div>';
    pickCount.textContent = visible + " ملف";
    updateSelectedCount();
  }

  function updateSelectedCount() {
    var set = selections[activeKey()];
    var n = 0;
    for (var k in set) { if (set.hasOwnProperty(k)) { n++; } }
    pickSelected.textContent = n + " مختار";
  }

  function setVisible(v) {
    var set = selections[activeKey()];
    for (var i = 0; i < orderItems.length; i++) {
      if (v) { set[orderItems[i].name] = 1; }
      else { delete set[orderItems[i].name]; }
    }
    renderPick();
  }

  pickList.addEventListener("change", function (e) {
    var t = e.target;
    if (!t.classList || !t.classList.contains("pickChk")) { return; }
    var idx = parseInt(t.getAttribute("data-i"), 10);
    var nm = orderItems[idx].name;
    var set = selections[activeKey()];
    if (t.checked) { set[nm] = 1; } else { delete set[nm]; }
    t.parentNode.classList.toggle("picked", t.checked);
    updateSelectedCount();
  });

  pickSearch.addEventListener("input", renderPick);
  document.getElementById("pickAll").addEventListener("click", function () { setVisible(true); });
  document.getElementById("pickNone").addEventListener("click", function () { setVisible(false); });

  function namesFromSet(set) {
    var out = [];
    for (var k in set) { if (set.hasOwnProperty(k)) { out.push(encodeURIComponent(k)); } }
    return out;
  }

  function finishPicking() {
    hideOverlay(pickOverlay);
    if (pickTarget) {
      runMoveTo(pickTarget, namesFromSet(selections[activeKey()]));
      pickTarget = "";
      return;
    }
    runSort(namesFromSet(selections.source), namesFromSet(selections.vo));
  }

  function advanceStep() {
    pickStep++;
    pickSearch.value = "";
    renderPick();
    pickList.scrollTop = 0;
  }

  pickNext.addEventListener("click", function () {
    if (pickStep < pickSteps.length - 1) { advanceStep(); }
    else { finishPicking(); }
  });

  pickBack.addEventListener("click", function () {
    if (pickTarget) {
      hideOverlay(pickOverlay);
      pickTarget = "";
      log("اتلغى الاختيار.");
    } else if (pickStep === 0) {
      hideOverlay(pickOverlay);
      showOverlay(askOverlay);
    } else {
      pickStep--;
      pickSearch.value = "";
      renderPick();
      pickList.scrollTop = 0;
    }
  });

  /* ---------- سؤال البداية ---------- */
  document.getElementById("askCancel").addEventListener("click", function () {
    hideOverlay(askOverlay);
    log("اتلغى الترتيب.");
  });
  document.getElementById("askNo").addEventListener("click", function () {
    hideOverlay(askOverlay);
    runSort([], []);
  });
  document.getElementById("askYes").addEventListener("click", function () {
    hideOverlay(askOverlay);
    startWizard();
  });

  /* ---------- تنفيذ الترتيب ---------- */
  function runSort(sourceNames, voNames) {
    log("جاري الترتيب…");
    var script = 'AFP_sortFiles("' + sourceNames.join(SEP) + '","' + voNames.join(SEP) + '")';
    es(script, function (res) {
      if (!res) { log("مفيش رد من البريمير."); return; }
      if (res.indexOf("OK:") !== 0) { log("حصلت مشكلة: " + res); return; }

      var p = res.substring(3).split("|");
      var moved = p[0];
      var failed = p[1];
      var created = p[2];
      var skipped = p[3];
      var fixed = p[4];
      var summary = p[5] || "";
      var createdNames = p[6] || "";

      var msg = "تم نقل " + moved + " ملف ✔";
      if (fixed !== "0") msg += " — ورجّع " + fixed + " فولدر متداخل لمكانهم";
      if (created !== "0") msg += " — فولدرات جديدة: " + createdNames.replace(/,/g, " · ");
      if (skipped !== "0") msg += " — وسيب " + skipped + " عنصر في مكانهم";
      if (failed !== "0") msg += " — فشل نقل " + failed;
      if (summary) msg += "\n" + summary.replace(/,/g, "   ·   ");
      log(msg);
    });
  }

  function runMoveTo(folder, names) {
    log("جاري نقل المختارين إلى " + folder + "…");
    es('AFP_moveTo("' + folder + '","' + names.join(SEP) + '")', function (res) {
      if (!res) { log("مفيش رد من البريمير."); return; }
      if (res.indexOf("OK:") !== 0) { log("حصلت مشكلة: " + res); return; }
      var p = res.substring(3).split("|");
      var moved = p[0], failed = p[1], created = p[2], name = p[3] || folder;
      var msg = "تم نقل " + moved + " ملف إلى " + name + " ✔";
      if (created !== "0") msg += " — واتعمل الفولدر";
      if (failed !== "0") msg += " — فشل نقل " + failed;
      log(msg);
    });
  }

  function openSinglePick(folder) {
    log("جاري قراءة ملفات المشروع…");
    es("AFP_scanItems()", function (res) {
      var items = [];
      if (res && res.indexOf("ERR:") !== 0 && res !== "NOPROJECT" && res !== "") {
        var chunks = res.split(SEP);
        for (var i = 0; i < chunks.length; i++) {
          var f = chunks[i].split(FIELD);
          if (f.length < 2) { continue; }
          var nm = f[0], auto = f[1], dur = parseFloat(f[2]);
          try { nm = decodeURIComponent(nm); } catch (e) {}
          try { auto = decodeURIComponent(auto); } catch (e2) {}
          var where = f[4] ? decodeURIComponent(f[4]) : "";
          items.push({ name: nm, auto: auto, dur: isNaN(dur) ? -1 : dur,
                       ext: f[3] || "", where: where });
        }
      }
      if (!items.length) { log("مفيش ملفات جاهزة للاختيار."); return; }
      orderItems = items;
      pickTarget = folder;
      pickSteps = [folder === "Source" ? "source" :
                   (folder === "Transition" ? "transition" :
                    (folder === "VoiceOver" ? "vo" : "custom"))];
      selections = { source: {}, vo: {}, transition: {}, custom: {} };
      pickStep = 0;
      pickSearch.value = "";
      renderPick();
      showOverlay(pickOverlay);
    });
  }

  document.getElementById("pickSourceBtn").addEventListener("click", function () { openSinglePick("Source"); });
  document.getElementById("pickVoBtn").addEventListener("click", function () { openSinglePick("VoiceOver"); });
  document.getElementById("pickTransitionBtn").addEventListener("click", function () { openSinglePick("Transition"); });

  document.getElementById("sortFiles").addEventListener("click", function () {
    runSort([], []);
  });

  /* ---------- فولدرات المشروع (تقرأ تلقائيًا) ---------- */
  var lastBinNames = "";
  var projectFolderNames = [];
  var FOLDER_ICONS = ["folder","film","mic","music","image","captions","swap","star","layers","audio","seq","pin"];
  var folderIcons = {};
  try { folderIcons = JSON.parse(localStorage.getItem("af_folder_icons") || "{}") || {}; }
  catch (e) { folderIcons = {}; }

  function defaultIcon(name) {
    var n = String(name || "").toLowerCase();
    if (/voice|vo\b/.test(n)) { return "mic"; }
    if (/source|footage/.test(n)) { return "film"; }
    if (/music|audio|sfx|sound/.test(n)) { return "music"; }
    if (/image|photo|png|jpg|gfx/.test(n)) { return "image"; }
    if (/srt|sub|caption/.test(n)) { return "captions"; }
    if (/transition|wipe/.test(n)) { return "swap"; }
    if (/sequence|timeline/.test(n)) { return "layers"; }
    return "folder";
  }
  function iconFor(name) {
    var v = folderIcons[name];
    if (v && FOLDER_ICONS.indexOf(v) >= 0) { return icon(v, 16); }
    if (v) { return v; }
    return icon(defaultIcon(name), 16);
  }

  function renderFolderCards() {
    var html = "";
    for (var j = 0; j < projectFolderNames.length; j++) {
      var n = projectFolderNames[j];
      html += '<button class="folder-item" data-folder="' + escAttr(n) + '" ' +
              'title="اضغط على الأيقونة لتغييرها">' +
                '<span class="ic" data-icon="' + escAttr(n) + '">' + iconFor(n) + '</span>' +
                '<span class="nm">' + esc(n) + '</span></button>';
    }
    el("projectFolders").innerHTML = html || '<div class="sub">مفيش فولدرات في المشروع.</div>';
  }

  function renderProjectFolders(res) {
    if (res === "EvalScript error.") {
      if (lastBinNames !== "__eval_error__") {
        el("projectFolders").innerHTML = '<div class="sub">سكربت البريمير مش متحمّل — أعد فتح البريمير.</div>';
        lastBinNames = "__eval_error__";
      }
      return;
    }
    if (!res || res.indexOf("ERR:") === 0 || res === "NOPROJECT") {
      el("projectFolders").innerHTML = '<div class="sub">مفيش مشروع مفتوح.</div>';
      lastBinNames = "";
      return;
    }
    var names = [];
    var chunks = res.split(SEP);
    for (var i = 0; i < chunks.length; i++) {
      if (!chunks[i]) { continue; }
      try { names.push(decodeURIComponent(chunks[i])); }
      catch (e) { names.push(chunks[i]); }
    }
    var key = names.join("|");
    if (key === lastBinNames) { return; }
    lastBinNames = key;
    projectFolderNames = names;
    var bc = document.getElementById("binsCount");
    if (bc) { bc.textContent = names.length + " BINS"; }
    fillBrowseSelect();

    renderFolderCards();
  }

  el("projectFolders").addEventListener("click", function (e) {
    if (!e.target.getAttribute) { return; }
    var iconName = e.target.getAttribute("data-icon");
    if (iconName) {
      var stored = folderIcons[iconName];
      var curKey = (stored && FOLDER_ICONS.indexOf(stored) >= 0) ? stored : defaultIcon(iconName);
      var idx = FOLDER_ICONS.indexOf(curKey);
      folderIcons[iconName] = FOLDER_ICONS[(idx + 1) % FOLDER_ICONS.length];
      try { localStorage.setItem("af_folder_icons", JSON.stringify(folderIcons)); } catch (e2) {}
      renderFolderCards();
      return;
    }
    var folder = e.target.getAttribute("data-folder");
    if (folder) { openSinglePick(folder); }
  });

  function pollFolders() {
    es("AFP_listBins()", renderProjectFolders);
  }

  /* ---------- تاب تصفح ملفات الفولدر ---------- */
  function fillBrowseSelect() {
    var current = browseSelect.value;
    var html = "";
    for (var i = 0; i < projectFolderNames.length; i++) {
      html += '<option value="' + escAttr(projectFolderNames[i]) + '">' +
              esc(projectFolderNames[i]) + '</option>';
    }
    browseSelect.innerHTML = html;
    if (current) { browseSelect.value = current; }
    showBrowseFiles();
  }

  var browseItems = [];
  var browsePath = [];

  function kindBadge(kind) {
    if (kind === "image") { return icon("image", 13) + " صورة"; }
    if (kind === "audio") { return icon("audio", 13) + " صوت"; }
    if (kind === "video") { return icon("film", 13) + " فيديو"; }
    return icon("doc", 13) + " ملف";
  }

  function mediaUrl(path) {
    var p = String(path || "").replace(/\\/g, "/");
    if (!p) { return ""; }
    if (p.charAt(0) === "/") { return "file://" + p; }
    return "file:///" + p;
  }

  function thumbHtml(path, kind) {
    var url = mediaUrl(path);
    if (!url) { return '<span class="pv-thumb icon">' + icon("doc", 16) + '</span>'; }
    if (kind === "image") {
      return '<img class="pv-thumb" src="' + escAttr(url) + '" loading="lazy">';
    }
    if (kind === "video") {
      return '<div class="pv-thumb icon thumb-video" data-video-src="' + escAttr(url) + '">' +
             icon("play", 15) + '</div>';
    }
    if (kind === "audio") { return '<span class="pv-thumb icon">' + icon("audio", 16) + '</span>'; }
    return '<span class="pv-thumb icon">' + icon("doc", 16) + '</span>';
  }

  var thumbIO = null;
  function upgradeThumb(el) {
    try {
      var url = el.getAttribute("data-video-src");
      if (!url || !el.parentNode) { return; }
      var v = document.createElement("video");
      v.className = "pv-thumb";
      v.src = url + "#t=0.1";
      v.preload = "metadata";
      v.muted = true;
      v.playsInline = true;
      v.onerror = function () {
        var d = document.createElement("span");
        d.className = "pv-thumb icon";
        d.innerHTML = icon("film", 16);
        if (v.parentNode) { v.parentNode.replaceChild(d, v); }
      };
      el.parentNode.replaceChild(v, el);
    } catch (e) {}
  }

  function enhanceThumbs() {
    var nodes = browseList.querySelectorAll("[data-video-src]");
    if (!nodes || !nodes.length) { return; }
    if (thumbIO) { try { thumbIO.disconnect(); } catch (e) {} }
    if (typeof IntersectionObserver === "undefined") {
      for (var i = 0; i < Math.min(nodes.length, 8); i++) { upgradeThumb(nodes[i]); }
      return;
    }
    thumbIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { upgradeThumb(en.target); thumbIO.unobserve(en.target); }
      });
    }, { rootMargin: "160px" });
    for (var j = 0; j < nodes.length; j++) { thumbIO.observe(nodes[j]); }
  }

  var player = null;
  var trimGen = 0;

  var FFMPEG = "C:\\Users\\ahmed\\AppData\\Local\\Microsoft\\WinGet\\Packages\\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\\ffmpeg-9.0.2-full_build\\bin\\ffmpeg.exe";
  var trimCache = {};

  function strHash(s) {
    var h = 0;
    for (var i = 0; i < s.length; i++) { h = ((h << 5) - h + s.charCodeAt(i)) | 0; }
    return Math.abs(h);
  }

  // Build a real trimmed file so CEP drag can carry the marked segment.
  function prepareTrim(item, inSec, outSec, cb) {
    try {
      var os = require("os"), path = require("path"), fs = require("fs"), cp = require("child_process");
      var key = item.path + "|" + inSec + "|" + outSec;
      if (trimCache[key]) { cb(trimCache[key]); return; }
      var ext = String(item.ext || "mp4");
      if (ext.charAt(0) !== ".") { ext = "." + ext; }
      var out = path.join(os.tmpdir(), "gika_trim_" + strHash(key) + ext);
      var args = ["-y", "-ss", String(inSec), "-i", item.path,
                  "-t", String(outSec - inSec), "-c", "copy", out];
      cp.execFile(FFMPEG, args, function (err) {
        if (!err && fs.existsSync(out) && fs.statSync(out).size > 0) {
          trimCache[key] = out;
          cb(out);
        } else {
          cb("");
        }
      });
    } catch (e) {
      cb("");
    }
  }

  function fmtTime(s) {
    if (!isFinite(s) || s < 0) { s = 0; }
    var m = Math.floor(s / 60);
    var sec = Math.floor(s % 60);
    return (m < 10 ? "0" : "") + m + ":" + (sec < 10 ? "0" : "") + sec;
  }

  function scrollPreviewIntoView() {
    try { browsePreview.scrollIntoView({ behavior: "smooth", block: "nearest" }); } catch (e) {}
  }

  function previewItem(idx, row) {
    var it = browseItems[idx];
    if (!it || it.kind === "folder") { return; }
    if (row && row.parentNode) {
      if (row.nextSibling) { row.parentNode.insertBefore(browsePreview, row.nextSibling); }
      else { row.parentNode.appendChild(browsePreview); }
    }
    var url = mediaUrl(it.path);
    var name = esc(it.name);
    var badge = '<span class="kind-badge ' + esc(it.kind) + '">' + kindBadge(it.kind) + '</span>';
    if (!url) {
      browsePreview.innerHTML = '<div class="pv-card"><div class="pv-head">' + badge +
        '<span class="pv-name">' + name + '</span></div><div class="pv-body">' +
        '<div class="sub">مفيش مسار للعرض.</div></div></div>';
      scrollPreviewIntoView();
      return;
    }

    var isVideo = (it.kind === "video");
    var isAudio = (it.kind === "audio");
    var fpsField = isVideo
      ? '<span class="sub" id="pvFpsHint" style="margin:0;">FPS…</span>' +
        '<input id="pvFps" class="pv-fps" value="30">'
      : "";
    var stage = "";
    if (isVideo) {
      stage = '<div class="pv-stage" id="pvDrag" draggable="true" title="اسحب للتايم لاين">' +
              '<div class="pv-veil" id="pvVeil"><div class="pv-spin"></div><span>Loading…</span></div>' +
              '<video id="pvMedia" src="' + escAttr(url) + '" preload="metadata" playsinline></video></div>';
    } else if (isAudio) {
      stage = '<div class="pv-stage" id="pvDrag" draggable="true" title="اسحب للتايم لاين">' +
              '<div class="pv-art">' + icon("music", 44) + '</div></div>' +
              '<audio id="pvMedia" src="' + escAttr(url) + '" preload="metadata"></audio>';
    } else if (it.kind === "image") {
      stage = '<div class="pv-stage" id="pvDrag" draggable="true" title="اسحب للتايم لاين">' +
              '<div class="pv-veil" id="pvVeil"><div class="pv-spin"></div><span>Loading…</span></div>' +
              '<img id="pvImg" src="' + escAttr(url) + '"></div>';
    } else {
      stage = '<div class="sub">' + esc(url) + '</div>';
    }
    var playBtn = (isVideo || isAudio) ? '<button class="pv-btn" id="pvPlay">' + icon("play", 14) + '</button>' : "";
    var stepBtns = isVideo
      ? '<button class="pv-btn" id="pvPrev">' + icon("prev", 14) + ' فريم</button>' +
        '<button class="pv-btn" id="pvNext">' + icon("next", 14) + ' فريم</button>'
      : "";

    browsePreview.innerHTML = '<div class="pv-card">' +
      '<div class="pv-head">' + badge + '<span class="pv-name">' + name + '</span>' +
        (it.path ? '<span class="pv-mark-info" id="pvMarkInfo">بدون marks — كامل الملف</span>' : "") +
        (it.path ? '<span class="pv-drag-hint">اسحب ↗</span>' : "") +
        fpsField + '</div>' +
      stage +
      '<div class="pv-controls">' +
        '<div class="pv-track-wrap"><div class="pv-marks" id="pvMarks"></div>' +
          '<input type="range" class="pv-range" id="pvRange" min="0" max="100" step="0.01" value="0"></div>' +
        '<div class="pv-row">' + playBtn + stepBtns +
          '<span class="pv-tc" id="pvTime">00:00 / 00:00</span></div>' +
        '<div class="pv-row" style="margin-top:6px;">' +
          '<button class="pv-btn mark-in" id="pvIn">Mark In [</button>' +
          '<button class="pv-btn mark-out" id="pvOut">Mark Out ]</button>' +
          '<button class="pv-btn" id="pvClear">مسح</button></div>' +
        '<div class="pv-row" style="margin-top:6px;">' +
          '<button class="pv-btn insert" id="pvInsert">' + icon("check", 13) + ' انزل المقطع على التايم لاين</button></div>' +
      '</div></div>';

    trimGen++;
    player = {
      it: it, media: document.getElementById("pvMedia") || null,
      range: document.getElementById("pvRange"),
      timeEl: document.getElementById("pvTime"),
      marks: document.getElementById("pvMarks"),
      kind: it.kind, in: -1, out: -1, dur: 0
    };

    function duration() {
      if (it.kind === "image") { return 5; }
      var d = player.media ? player.media.duration : 0;
      return (isFinite(d) && d > 0) ? d : 0;
    }
    function now() {
      if (it.kind === "image") { return 0; }
      return player.media ? (player.media.currentTime || 0) : 0;
    }
    function fps() {
      var f = parseFloat((document.getElementById("pvFps") || {}).value);
      return (isFinite(f) && f > 0) ? f : 30;
    }
    function updateUi() {
      var d = duration();
      player.dur = d;
      if (player.range) {
        player.range.max = String(d || 100);
        player.range.value = String(now());
      }
      if (player.timeEl) { player.timeEl.textContent = fmtTime(now()) + " / " + fmtTime(d); }
      if (player.marks && d > 0) {
        var lo = player.in;
        var hi = player.out;
        if (lo >= 0 && hi >= 0 && hi < lo) { var tmp = lo; lo = hi; hi = tmp; }
        var a = lo >= 0 ? (lo / d) * 100 : -1;
        var b = hi >= 0 ? (hi / d) * 100 : -1;
        var h = "";
        if (a >= 0 && b >= a) {
          h += '<div class="pv-mark-out" style="left:' + a + '%;width:' + (b - a) + '%"></div>';
        }
        if (a >= 0) { h += '<div class="pv-mark-in" style="left:' + a + '%;width:2px"></div>'; }
        if (b >= a && b >= 0) { h += '<div class="pv-mark-out" style="left:' + b + '%;width:2px"></div>'; }
        player.marks.innerHTML = h;
      }
      var info = document.getElementById("pvMarkInfo");
      if (info) {
        var lo = player.in;
        var hi = player.out;
        if (lo >= 0 && hi >= 0 && hi < lo) { var swp = lo; lo = hi; hi = swp; }
        info.textContent = (lo >= 0 && hi > lo)
          ? ("المقطع: " + fmtTime(lo) + " → " + fmtTime(hi))
          : "بدون marks — كامل الملف";
      }
    }
    player.update = updateUi;

    var veil = document.getElementById("pvVeil");
    function hideVeil() { if (veil) { veil.classList.add("hidden"); } }
    if (player.media) {
      player.media.addEventListener("loadeddata", hideVeil);
      player.media.addEventListener("error", hideVeil);
    }
    var pvImgEl = document.getElementById("pvImg");
    if (pvImgEl) {
      pvImgEl.addEventListener("load", hideVeil);
      pvImgEl.addEventListener("error", hideVeil);
    }
    setTimeout(hideVeil, 2500);

    function makeDragGhost() {
      var g = document.createElement("div");
      g.className = "pv-drag-ghost";
      if (it.kind === "image") {
        var im = document.createElement("img");
        im.src = url;
        g.appendChild(im);
      } else {
        g.innerHTML = icon(it.kind === "video" ? "film" : (it.kind === "audio" ? "music" : "doc"), 22);
      }
      document.body.appendChild(g);
      return g;
    }

    var dragEl = document.getElementById("pvDrag");
    if (dragEl && it.path) {
      dragEl.addEventListener("dragstart", function (e) {
        try {
          var payload = (player && player.it === it && player.trimPath) ? player.trimPath : it.path;
          e.dataTransfer.setData("com.adobe.cep.dnd.file.0", payload);
          e.dataTransfer.setData("text/plain", payload);
          e.dataTransfer.effectAllowed = "copy";
          var gi = (player && player.it === it) ? player.in : -1;
          var go = (player && player.it === it) ? player.out : -1;
          if (gi >= 0 && go > gi) {
            es('AFP_applyMarks("' + encodeURIComponent(it.path) + '",' +
               gi + "," + go + ")");
          }
          var ghost = makeDragGhost();
          try { e.dataTransfer.setDragImage(ghost, 36, 24); } catch (eImg) {}
          setTimeout(function () {
            if (ghost.parentNode) { ghost.parentNode.removeChild(ghost); }
          }, 200);
          log("اسحب وسيب في التايم لاين — المقطع المحدد هيترسم");
        } catch (err) {
          log("السحب مش متاح: " + err);
        }
      });
    }

    var play = document.getElementById("pvPlay");
    if (play && player.media) {
      play.addEventListener("click", function () {
        if (player.media.paused) { player.media.play(); play.innerHTML = icon("pause", 14); }
        else { player.media.pause(); play.innerHTML = icon("play", 14); }
      });
    }
    if (player.media) {
      player.media.addEventListener("timeupdate", updateUi);
      player.media.addEventListener("loadedmetadata", updateUi);
    }
    if (player.range) {
      player.range.addEventListener("input", function () {
        if (player.media) { player.media.currentTime = parseFloat(player.range.value); }
        updateUi();
      });
    }
    var prev = document.getElementById("pvPrev");
    if (prev) {
      prev.addEventListener("click", function () {
        if (player.media) { player.media.currentTime = Math.max(0, now() - 1 / fps()); }
        updateUi();
      });
    }
    var next = document.getElementById("pvNext");
    if (next) {
      next.addEventListener("click", function () {
        if (player.media) { player.media.currentTime = Math.min(duration(), now() + 1 / fps()); }
        updateUi();
      });
    }
    var trimTimer = null;
    function maybePrepareTrim() {
      var gen = ++trimGen;
      player.trimPath = "";
      if (trimTimer) { clearTimeout(trimTimer); }
      if (player.in < 0 || player.out <= player.in || !it.path) { return; }
      log("جاري تجهيز المقطع…");
      trimTimer = setTimeout(function () {
        if (gen !== trimGen) { return; }
        prepareTrim(it, player.in, player.out, function (p) {
          if (gen !== trimGen) { return; }
          if (p) {
            player.trimPath = p;
            log("المقطع جاهز («" + fmtTime(player.in) + "→" + fmtTime(player.out) + "») — اسحبه ✔");
          } else {
            log("مش قادر أجهز ملف مقصوص — السحب هياخد الملف كامل");
          }
        });
      }, 350);
    }
    document.getElementById("pvIn").addEventListener("click", function () {
      player.in = now();
      if (player.out >= 0 && player.out < player.in) { player.out = -1; }
      updateUi();
      maybePrepareTrim();
    });
    document.getElementById("pvOut").addEventListener("click", function () {
      player.out = now();
      if (player.in < 0 || player.out <= player.in) { player.in = -1; }
      updateUi();
      maybePrepareTrim();
    });
    document.getElementById("pvClear").addEventListener("click", function () {
      player.in = -1; player.out = -1; player.trimPath = ""; updateUi();
    });
    document.getElementById("pvInsert").addEventListener("click", function () {
      var inSec = player.in;
      var outSec = player.out;
      if (inSec >= 0 && outSec >= 0 && outSec < inSec) {
        var sw = inSec; inSec = outSec; outSec = sw;
      }
      if (it.kind === "image") { inSec = 0; outSec = 5; }
      var script = 'AFP_insertMedia("' + encodeURIComponent(it.path) + '","' + it.kind +
                   '",' + inSec + "," + outSec + ")";
      es(script, function (res) {
        if (!res || res.indexOf("OK|") !== 0) {
          log("مش ممكن الإدراج: " + (res || "مفيش رد"));
          return;
        }
        var msg = "اتضاف للتايم لاين ✔ — " + res.substring(3);
        if (inSec >= 0 && outSec > inSec) { msg += " · " + fmtTime(inSec) + "→" + fmtTime(outSec); }
        log(msg);
      });
    });
    updateUi();

    function loadFps() {
      if (loadFps.done) { return; }
      loadFps.done = true;
      if (!isVideo || !it.path) { return; }
      es('AFP_getFps("' + encodeURIComponent(it.path) + '")', function (r) {
        var f = parseFloat(r);
        var fpsEl = document.getElementById("pvFps");
        var hint = document.getElementById("pvFpsHint");
        if (fpsEl && isFinite(f) && f > 0) { fpsEl.value = String(f); }
        if (hint) { hint.textContent = (isFinite(f) && f > 0 ? "FPS " + f + " ✓" : "FPS 30"); }
      });
    }
    if (player.media) {
      player.media.addEventListener("loadedmetadata", loadFps);
      setTimeout(loadFps, 900);
    } else {
      loadFps();
    }
    scrollPreviewIntoView();
  }

  function crumbsHtml() {
    var html = '<div class="crumbs"><button class="crumb' +
      (browsePath.length === 0 ? " active" : "") + '" data-crumb="-1">الجذر</button>';
    for (var i = 0; i < browsePath.length; i++) {
      html += '<button class="crumb' + (i === browsePath.length - 1 ? " active" : "") +
              '" data-crumb="' + i + '">' + esc(browsePath[i]) + '</button>';
    }
    return html + '</div>';
  }

  function renderBrowse(res) {
    if (res === "EvalScript error.") {
      browseList.innerHTML = '<div class="sub">سكربت البريمير مش متحمّل — اقفل البريمير من Task Manager وافتحه تاني (Restart-Premiere-Clean.bat).</div>';
      return;
    }
    if (!res || res.indexOf("ERR:") === 0) {
      browseList.innerHTML = '<div class="sub">مش قادر أقرأ الفولدر.</div>';
      return;
    }
    var parts = res.split(SEP);
    browseItems = [];
    var foldersHtml = "";
    var filesHtml = "";
    var folderCount = 0;
    var fileCount = 0;
    for (var i = 0; i < parts.length; i++) {
      if (!parts[i]) { continue; }
      var f = parts[i].split(FIELD);
      var nm = f[0];
      try { nm = decodeURIComponent(nm); } catch (e) {}
      var typ = f[1] || "file";
      var dur = parseFloat(f[2]);
      var ext = f[3] || "";
      var path = f[4] ? decodeURIComponent(f[4]) : "";
      var kind = f[5] || "other";
      browseItems.push({ name: nm, type: typ, dur: isNaN(dur) ? -1 : dur,
                         ext: ext, path: path, kind: kind });
      if (typ === "folder") {
        folderCount++;
        foldersHtml += '<div class="frow brow-row" data-folder-go="' + i + '">' +
          '<span class="folder-icon">' + icon("folder", 16) + '</span>' +
          '<span class="fbody"><span class="fname">' + esc(nm) + '</span>' +
          '<span class="fmeta">فولدر — اضغط للدخول</span></span></div>';
      } else {
        fileCount++;
        var meta = kindBadge(kind) + (isNaN(dur) ? "" : " · " + Math.round(dur) + "ث") +
                   (ext ? " · " + esc(ext.toUpperCase()) : "");
        filesHtml += '<div class="frow brow-row" data-file="' + i + '">' +
          thumbHtml(path, kind) +
          '<span class="fbody"><span class="fname">' + esc(nm) + '</span>' +
          '<span class="fmeta">' + meta + '</span></span></div>';
      }
    }
    browseList.innerHTML = crumbsHtml() + foldersHtml + filesHtml;
    enhanceThumbs();
    if (!folderCount && !fileCount) {
      browseList.innerHTML += '<div class="sub">الفولدر فاضي.</div>';
    }
    log("المسار: " + (browsePath.join("/") || "الجذر") + " · " +
        folderCount + " فولدر · " + fileCount + " ملف");
  }

  var lastBrowsePath = "";
  function parkPreview() {
    var card = browseList.parentNode;
    if (card && browsePreview.parentNode !== card) { card.appendChild(browsePreview); }
    else if (card) { card.appendChild(browsePreview); }
  }

  function showBrowseFiles() {
    parkPreview();
    var key = browsePath.join("/");
    if (key !== lastBrowsePath) {
      browsePreview.innerHTML = "";
      lastBrowsePath = key;
    }
    es('AFP_browseFolder("' + safeScriptName(key) + '")', renderBrowse);
  }

  browseList.addEventListener("click", function (e) {
    var t = e.target;
    if (t.classList && t.classList.contains("crumb")) {
      var ci = parseInt(t.getAttribute("data-crumb"), 10);
      browsePath = ci < 0 ? [] : browsePath.slice(0, ci + 1);
      showBrowseFiles();
      return;
    }
    var row = t;
    while (row && (!row.classList || !row.classList.contains("brow-row"))) {
      row = row.parentNode;
    }
    if (!row) { return; }
    var fi = row.getAttribute("data-file");
    var fo = row.getAttribute("data-folder-go");
    if (fi !== null && fi !== undefined) { previewItem(parseInt(fi, 10), row); }
    else if (fo !== null && fo !== undefined) {
      var it = browseItems[parseInt(fo, 10)];
      if (it) { browsePath.push(it.name); showBrowseFiles(); }
    }
  });

  browseSelect.addEventListener("change", function () {
    browsePath = [browseSelect.value];
    showBrowseFiles();
  });

  /* ---------- زرار فولدر جديد (Pop-up) ---------- */
  function safeScriptName(s) {
    return String(s || "").replace(/["\\]/g, "").replace(/[\u0001\u0002]/g, "");
  }

  document.getElementById("newFolderBtn").addEventListener("click", function () {
    el("newFolderName").value = "";
    showOverlay(el("newFolderOverlay"));
    el("newFolderName").focus();
  });
  document.getElementById("newFolderCancel").addEventListener("click", function () {
    hideOverlay(el("newFolderOverlay"));
  });
  document.getElementById("newFolderCreate").addEventListener("click", function () {
    var name = safeScriptName((el("newFolderName").value || "").trim());
    if (!name) { log("اكتب اسم الفولدر الأول."); return; }
    hideOverlay(el("newFolderOverlay"));
    es('AFP_createBins("' + name + '")', function (res) {
      if (!res || res.indexOf("OK:") !== 0) { log("حصلت مشكلة: " + res); return; }
      log("اتعمل الفولدر «" + name + "» ✔ — تقدر تختاره من فولدرات المشروع");
      pollFolders();
    });
  });

  /* ---------- ابدأ ---------- */
  setTimeout(function () { es("AFP_projectInfo()", handleInfo); }, 800);
  setTimeout(pollFolders, 1000);
  setInterval(function () { es("AFP_projectInfo()", handleInfo); }, POLL_MS);
  setInterval(pollFolders, 6000);
})();
