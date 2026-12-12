// ============================================================
// host.jsx - ExtendScript host for "Auto Folders" panel
// ASCII ONLY - Adobe ExtendScript is an old ES3 engine.
// Entry points: AFP_projectInfo, AFP_createBins,
//               AFP_scanItems, AFP_sortFiles
// ============================================================

var AFP_SEP = "\u0001";
var AFP_FIELD = "\u0002";
var AFP_AUDIO_THRESHOLD = 30;

function AFP_projectInfo() {
    try {
        var proj = app.project;
        if (proj === null || proj === undefined) { return "NONE"; }
        var cnt = 0;
        try { cnt = proj.rootItem.children.numItems; } catch (e1) { cnt = -1; }
        var p = "";
        try { p = proj.path; } catch (e2) { p = ""; }
        return proj.name + "|" + (p || "") + "|" + cnt;
    } catch (e) {
        return "ERR:" + e;
    }
}

function AFP_createBins(namesStr) {
    try {
        if (app.project === null || app.project === undefined) { return "NOPROJECT"; }
        var root = app.project.rootItem;
        var names = namesStr.split(AFP_SEP);
        var existing = {};
        var i;
        for (i = 0; i < root.children.numItems; i++) {
            existing[AFP_binKey(root.children[i].name)] = true;
        }
        var created = 0;
        for (i = 0; i < names.length; i++) {
            var n = names[i];
            if (!n) { continue; }
            if (existing[AFP_binKey(n)]) { continue; }
            if (root.createBin(n)) { created++; }
        }
        return "OK:" + created;
    } catch (e) {
        return "ERR:" + e;
    }
}

// Same name ignoring case and spaces. Plain string ops, no regex.
function AFP_binKey(s) {
    var out = "";
    var v = String(s || "").toLowerCase();
    for (var i = 0; i < v.length; i++) {
        if (v.charAt(i) !== " " && v.charAt(i) !== "\t") { out += v.charAt(i); }
    }
    return out;
}

// Get a bin by path ("Footage/Images"), creating missing levels.
function AFP_getOrCreateBin(root, path, state) {
    var parts = String(path || "").split("/");
    var parent = root;
    for (var i = 0; i < parts.length; i++) {
        var key = AFP_binKey(parts[i]);
        var kids = [];
        var j;
        try {
            for (j = 0; j < parent.children.numItems; j++) { kids.push(parent.children[j]); }
        } catch (e0) { return null; }
        var found = null;
        for (j = 0; j < kids.length; j++) {
            if (AFP_isBin(kids[j]) && AFP_binKey(kids[j].name) === key) {
                found = kids[j];
                break;
            }
        }
        if (!found) {
            try { found = parent.createBin(parts[i]); }
            catch (e1) { return null; }
            if (found && state) {
                state.created++;
                state.names.push(parts[i]);
            }
        }
        if (!found) { return null; }
        parent = found;
    }
    return parent;
}

function AFP_knownBins() {
    return {
        "Source": 1,
        "Sound Design": 1,
        "SRT": 1,
        "Transition": 1,
        "Footage": 1,
        "Music": 1,
        "TimeLine": 1,
        "VoiceOver": 1,
        "Nested": 1,
        "Comp": 1,
        "Adjustment": 1
    };
}

function AFP_isBin(it) {
    try {
        var t = it.type;
        if (t === "BIN" || t === "ROOT") { return true; }
        if (t === 2 || t === 3) { return true; }
        var ts = String(t).toUpperCase();
        if (ts.indexOf("BIN") >= 0 || ts.indexOf("ROOT") >= 0) { return true; }
    } catch (e) {}
    return false;
}

function AFP_duration(item) {
    try {
        var out = item.getOutPoint();
        var inn = item.getInPoint();
        if (out && typeof out.seconds === "number") {
            var d = out.seconds;
            if (inn && typeof inn.seconds === "number") { d = d - inn.seconds; }
            if (d > 0) { return d; }
            if (out.seconds > 0) { return out.seconds; }
        }
    } catch (e) {}
    return -1;
}

function AFP_isAudioExt(ext) {
    return (ext === "wav" || ext === "mp3" || ext === "aac" || ext === "m4a" ||
            ext === "aif" || ext === "aiff" || ext === "flac" || ext === "ogg" || ext === "opus");
}

// Transition detection: no regex, plain string checks only.
// ExtendScript's old regex engine can fail to parse advanced patterns.
function AFP_isTransition(low, mediaPath) {
    // Main rule: any "transition" word anywhere in the media path.
    var p = String(mediaPath || "").toLowerCase();
    if (p.indexOf("transition") >= 0) { return true; }

    var words = ["transition", "wipe", "dissolve", "fade", "xfade"];
    for (var i = 0; i < words.length; i++) {
        if (low.indexOf(words[i]) >= 0) { return true; }
    }
    if (low.indexOf("trans_") === 0) { return true; }
    if (low.indexOf("trans-") === 0) { return true; }
    if (low.indexOf("tr_") === 0) { return true; }
    if (low.indexOf("tr-") === 0) { return true; }
    return false;
}

// Items generated from File > New > ... inside Premiere have no media path.
function AFP_isSynthetic(low) {
    var words = [
        "adjustment layer", "adjustment",
        "bars and tone", "bars & tone", "bars and tone",
        "black video", "color matte", "colour matte",
        "counting leader", "transparent video",
        "offline file", "newblue title", "title pro"
    ];
    for (var i = 0; i < words.length; i++) {
        if (low.indexOf(words[i]) >= 0) { return true; }
    }
    return false;
}

function AFP_targetBin(item, sourceSet, voSet) {
    var name = item.name || "";
    var low = name.toLowerCase();
    var mediaPath = "";
    try { mediaPath = (item.getMediaPath() || "").toLowerCase(); } catch (e0) {}
    var ext = "";
    var m = low.match(/\.([a-z0-9]+)$/);
    if (m) {
        ext = m[1];
    } else {
        m = mediaPath.match(/\.([a-z0-9]+)$/);
        if (m) { ext = m[1]; }
    }

    if (sourceSet && sourceSet[name] === 1) { return "Source"; }
    if (voSet && voSet[name] === 1) { return "VoiceOver"; }

    if (AFP_isSynthetic(low)) { return "Adjustment"; }

    try {
        if (item.isSequence()) {
            return (low.indexOf("nested") >= 0) ? "Nested" : "TimeLine";
        }
    } catch (e1) {}

    if (ext === "srt" || ext === "ass" || ext === "ssa" || ext === "vtt") {
        return "SRT";
    }
    if (ext === "aep") {
        return "Comp";
    }
    if (AFP_isAudioExt(ext)) {
        var dur = AFP_duration(item);
        if (dur >= 0) {
            return (dur < AFP_AUDIO_THRESHOLD) ? "Sound Design" : "Music";
        }
        if (low.indexOf("sfx") >= 0 || low.indexOf("sound") >= 0 || low.indexOf("effect") >= 0) {
            return "Sound Design";
        }
        return "Music";
    }
    if (AFP_isTransition(low, mediaPath)) {
        return "Transition";
    }
    // jpg/png inside Footage/Images, video inside Footage/Videos
    if (ext === "jpg" || ext === "jpeg") {
        return "Footage/Images/JPG";
    }
    if (ext === "png") {
        return "Footage/Images/PNG";
    }
    if (ext === "mp4" || ext === "mov" || ext === "mkv" || ext === "avi" ||
        ext === "mxf" || ext === "m4v" || ext === "mpg" || ext === "mpeg" ||
        ext === "webm" || ext === "3gp") {
        return "Footage/Videos";
    }
    return "Footage";
}

function AFP_fixNestedBins(root, known) {
    var fixed = 0;
    function walk(parent, depth) {
        var kids = [];
        var j;
        try {
            for (j = 0; j < parent.children.numItems; j++) {
                kids.push(parent.children[j]);
            }
        } catch (e) { return; }
        for (j = 0; j < kids.length; j++) {
            var k = kids[j];
            var isKnown = (known[k.name] === 1);
            var isB = AFP_isBin(k);
            if (isKnown && depth > 0) {
                if (k.moveBin(root) === 0) { fixed++; }
            }
            if (isB || isKnown) {
                walk(k, depth + 1);
            }
        }
    }
    walk(root, 0);
    return fixed;
}

function AFP_scanItems() {
    try {
        if (app.project === null || app.project === undefined) { return "NOPROJECT"; }
        var root = app.project.rootItem;
        var out = [];
        var i;
        for (i = 0; i < root.children.numItems; i++) {
            var it = root.children[i];
            if (AFP_isBin(it)) { continue; }

            var nm = it.name || "";
            if (!nm) { continue; }
            var low = nm.toLowerCase();
            var mp = "";
            try { mp = it.getMediaPath() || ""; } catch (e1) {}
            var ext = "";
            var m = low.match(/\.([a-z0-9]+)$/);
            if (m) {
                ext = m[1];
            } else {
                m = mp.toLowerCase().match(/\.([a-z0-9]+)$/);
                if (m) { ext = m[1]; }
            }
            var auto = AFP_targetBin(it, {}, {});
            out.push(encodeURIComponent(nm) + AFP_FIELD + auto + AFP_FIELD +
                     AFP_duration(it) + AFP_FIELD + ext + AFP_FIELD +
                     encodeURIComponent("Root"));
        }
        return out.join(AFP_SEP);
    } catch (e) {
        return "ERR:" + e;
    }
}

// List every bin in the project root (built-in and hand-made), encoded names.
function AFP_listBins() {
    try {
        if (app.project === null || app.project === undefined) { return "NOPROJECT"; }
        var root = app.project.rootItem;
        var out = [];
        for (var i = 0; i < root.children.numItems; i++) {
            var it = root.children[i];
            if (AFP_isBin(it) && it.name) {
                out.push(encodeURIComponent(it.name));
            }
        }
        return out.join(AFP_SEP);
    } catch (e) {
        return "ERR:" + e;
    }
}

// Rough media kind from the extension: image / audio / video / other.
function AFP_mediaKind(ext) {
    if (ext === "jpg" || ext === "jpeg" || ext === "png" || ext === "gif" ||
        ext === "bmp" || ext === "tif" || ext === "tiff" || ext === "psd" ||
        ext === "ai" || ext === "svg" || ext === "exr") { return "image"; }
    if (AFP_isAudioExt(ext)) { return "audio"; }
    if (ext === "mp4" || ext === "mov" || ext === "mkv" || ext === "avi" ||
        ext === "mxf" || ext === "m4v" || ext === "mpg" || ext === "mpeg" ||
        ext === "webm" || ext === "3gp") { return "video"; }
    return "other";
}

// Files inside one chosen folder (for the browse tab).
// name <US> duration <US> ext <US> mediaPath <US> kind ; items joined by AFP_SEP
function AFP_listFolderFiles(folderName) {
    try {
        if (app.project === null || app.project === undefined) { return "NOPROJECT"; }
        var root = app.project.rootItem;
        var target = null;
        var i;
        for (i = 0; i < root.children.numItems; i++) {
            var it = root.children[i];
            if (AFP_isBin(it) && AFP_binKey(it.name) === AFP_binKey(folderName)) {
                target = it;
                break;
            }
        }
        if (!target) { return ""; }
        var out = [];
        for (i = 0; i < target.children.numItems; i++) {
            var child = target.children[i];
            if (AFP_isBin(child)) { continue; }
            var nm = child.name || "";
            if (!nm) { continue; }
            var dur = AFP_duration(child);
            var ext = "";
            var m = nm.toLowerCase().match(/\.([a-z0-9]+)$/);
            if (m) { ext = m[1]; }
            var mediaPath = "";
            try { mediaPath = child.getMediaPath() || ""; } catch (e2) {}
            var kind = AFP_mediaKind(ext);
            out.push(encodeURIComponent(nm) + AFP_FIELD + dur + AFP_FIELD + ext +
                     AFP_FIELD + encodeURIComponent(mediaPath) + AFP_FIELD + kind);
        }
        return out.join(AFP_SEP);
    } catch (e) {
        return "ERR:" + e;
    }
}

// Browse any folder path ("Footage/Images/JPG").
// Each entry: name <US> type(folder|file) <US> duration <US> ext <US> mediaPath <US> kind
function AFP_browseFolder(pathStr) {
    try {
        if (app.project === null || app.project === undefined) { return "NOPROJECT"; }
        var root = app.project.rootItem;
        var parts = String(pathStr || "").split("/");
        var folder = root;
        var i;
        for (i = 0; i < parts.length; i++) {
            if (!parts[i]) { continue; }
            var found = null;
            var j;
            for (j = 0; j < folder.children.numItems; j++) {
                var it = folder.children[j];
                if (AFP_isBin(it) && AFP_binKey(it.name) === AFP_binKey(parts[i])) {
                    found = it;
                    break;
                }
            }
            if (!found) { return ""; }
            folder = found;
        }

        var out = [];
        for (i = 0; i < folder.children.numItems; i++) {
            var child = folder.children[i];
            var nm = child.name || "";
            if (!nm) { continue; }
            if (AFP_isBin(child)) {
                out.push(encodeURIComponent(nm) + AFP_FIELD + "folder" + AFP_FIELD +
                         "0" + AFP_FIELD + "" + AFP_FIELD + "" + AFP_FIELD + "folder");
                continue;
            }
            var low = nm.toLowerCase();
            var ext = "";
            var m = low.match(/\.([a-z0-9]+)$/);
            if (m) { ext = m[1]; }
            var mp = "";
            try { mp = child.getMediaPath() || ""; } catch (e1) {}
            out.push(encodeURIComponent(nm) + AFP_FIELD + "file" + AFP_FIELD +
                     AFP_duration(child) + AFP_FIELD + ext + AFP_FIELD +
                     encodeURIComponent(mp) + AFP_FIELD + AFP_mediaKind(ext));
        }
        return out.join(AFP_SEP);
    } catch (e) {
        return "ERR:" + e;
    }
}

// Insert the previewed media into the active sequence at the playhead.
// pathStr: media path; kind: video|audio|image; inSec/outSec: marks (-1 = none)
function AFP_insertMedia(pathStr, kind, inSec, outSec) {
    try {
        if (app.project === null || app.project === undefined) { return "ERR:NOPROJECT"; }
        var seq = app.project.activeSequence;
        if (!seq) { return "ERR:NOSEQ"; }
        var root = app.project.rootItem;
        var path = decodeURIComponent(String(pathStr || ""));
        var matches = root.findItemsMatchingMediaPath(path, 1);
        if (!matches || !matches.length) { return "ERR:NOITEM"; }
        var item = matches[0];

        if (inSec >= 0) {
            try { item.setInPoint(inSec, 4); } catch (e1) {}
        }
        if (outSec > inSec) {
            try { item.setOutPoint(outSec, 4); } catch (e2) {}
        }

        var pos = 0;
        try { pos = seq.getPlayerPosition().seconds; } catch (e3) {}
        var ticks = String(Math.round(pos * 254016000000));
        var tm = null;
        try { tm = new Time(); tm.seconds = pos; } catch (eT) {}

        var isAudio = (kind === "audio");
        var tracks = isAudio ? seq.audioTracks : seq.videoTracks;
        var count = (tracks && tracks.numTracks) ? tracks.numTracks : 1;
        var method = "";
        var ok = false;

        // 1) new upper track via Sequence.insertClip
        try {
            if (tm) { ok = seq.insertClip(item, tm, isAudio ? -1 : count, isAudio ? count : -1); }
            if (ok === false || ok === undefined) {
                ok = seq.insertClip(item, ticks, isAudio ? -1 : count, isAudio ? count : -1);
            }
            if (ok !== false && ok !== undefined) { method = "new-track"; }
        } catch (eA) {}

        // 2) existing first track via Sequence.insertClip
        if (!method) {
            try {
                if (tm) { ok = seq.insertClip(item, tm, isAudio ? -1 : 0, isAudio ? 0 : -1); }
                if (ok === false || ok === undefined) {
                    ok = seq.insertClip(item, ticks, isAudio ? -1 : 0, isAudio ? 0 : -1);
                }
                if (ok !== false && ok !== undefined) { method = "track-0"; }
            } catch (eB) {}
        }

        // 3) Sequence.overwriteClip with ticks
        if (!method) {
            try {
                ok = seq.overwriteClip(item, ticks, isAudio ? -1 : 0, isAudio ? 0 : -1);
                if (ok !== false && ok !== undefined) { method = "seq-overwrite"; }
            } catch (eC) {}
        }

        // 4) Track.overwriteClip with ticks (0-based and 1-based)
        if (!method && tracks) {
            var idxs = [0, 1];
            for (var q = 0; q < idxs.length; q++) {
                try {
                    var tr = tracks[idxs[q]];
                    if (tr && tr.overwriteClip) {
                        ok = tr.overwriteClip(item, ticks);
                        if (ok !== false && ok !== undefined) { method = "track-overwrite-" + idxs[q]; break; }
                    }
                } catch (eD) {}
            }
        }

        if (!method) { return "ERR:INSERTFAILED"; }
        return "OK|" + item.name + "|" + pos + "|" + method;
    } catch (e) {
        return "ERR:" + e;
    }
}

// Real frame rate of a clip from Premiere's footage interpretation.
// Falls back to the active sequence frame rate, then to 30.
function AFP_getFps(pathStr) {
    try {
        if (app.project === null || app.project === undefined) { return "30"; }
        var path = decodeURIComponent(String(pathStr || ""));
        var matches = app.project.rootItem.findItemsMatchingMediaPath(path, 1);
        if (matches && matches.length) {
            var fi = null;
            try { fi = matches[0].getFootageInterpretation(); } catch (e1) {}
            if (fi && typeof fi.frameRate === "number" && fi.frameRate > 0) {
                return String(Math.round(fi.frameRate * 100) / 100);
            }
        }
        var seq = app.project.activeSequence;
        if (seq && seq.timebase) {
            var tb = parseFloat(seq.timebase);
            if (tb > 0) {
                var f = 254016000000 / tb;
                if (f > 0) { return String(Math.round(f * 100) / 100); }
            }
        }
        return "30";
    } catch (e) {
        return "30";
    }
}

// Apply in/out marks to the source project item.
function AFP_applyMarks(pathStr, inSec, outSec) {
    try {
        if (app.project === null || app.project === undefined) { return "ERR:NOPROJECT"; }
        var path = decodeURIComponent(String(pathStr || ""));
        var matches = app.project.rootItem.findItemsMatchingMediaPath(path, 1);
        if (!matches || !matches.length) { return "ERR:NOITEM"; }
        var item = matches[0];
        if (inSec >= 0) { item.setInPoint(inSec, 4); }
        if (outSec > inSec) { item.setOutPoint(outSec, 4); }
        return "OK|" + item.name + "|" + inSec + "|" + outSec;
    } catch (e) {
        return "ERR:" + e;
    }
}

function AFP_makeSet(s) {
    var set = {};
    if (!s) { return set; }
    var parts = s.split(AFP_SEP);
    for (var i = 0; i < parts.length; i++) {
        if (!parts[i]) { continue; }
        try { set[decodeURIComponent(parts[i])] = 1; }
        catch (e) { set[parts[i]] = 1; }
    }
    return set;
}

// Manually move only the chosen files into one chosen folder.
// namesStr: encoded file names joined with AFP_SEP
// Returns "OK:<moved>|<failed>|<created>|<folderName>" or "ERR:..."
function AFP_moveTo(folderName, namesStr) {
    try {
        if (app.project === null || app.project === undefined) { return "NOPROJECT"; }
        var root = app.project.rootItem;
        var chosen = {};
        var parts = String(namesStr || "").split(AFP_SEP);
        for (var p = 0; p < parts.length; p++) {
            if (!parts[p]) { continue; }
            try { chosen[decodeURIComponent(parts[p])] = 1; }
            catch (e0) { chosen[parts[p]] = 1; }
        }

        var bin = null;
        var i;
        for (i = 0; i < root.children.numItems; i++) {
            var it = root.children[i];
            if (AFP_binKey(it.name) === AFP_binKey(folderName) && AFP_isBin(it)) {
                bin = it;
                break;
            }
        }
        var created = 0;
        if (!bin) {
            bin = root.createBin(folderName);
            if (bin) { created++; }
        }
        if (!bin) { return "OK:0|0|0|" + folderName; }

        var moved = 0;
        var failed = 0;
        var items = [];
        for (i = 0; i < root.children.numItems; i++) {
            var cand = root.children[i];
            if (!AFP_isBin(cand) && chosen[cand.name] === 1) { items.push(cand); }
        }
        for (i = 0; i < items.length; i++) {
            try {
                var r = items[i].moveBin(bin);
                if (r === 0 || r === undefined || r === null || r === true) { moved++; }
                else { failed++; }
            } catch (e1) {
                failed++;
            }
        }
        return "OK:" + moved + "|" + failed + "|" + created + "|" + folderName;
    } catch (e) {
        return "ERR:" + e;
    }
}

function AFP_sortFiles(sourceStr, voStr) {
    try {
        if (app.project === null || app.project === undefined) { return "NOPROJECT"; }
        var root = app.project.rootItem;
        var known = AFP_knownBins();
        var fixed = AFP_fixNestedBins(root, known);
        var sourceSet = AFP_makeSet(sourceStr);
        var voSet = AFP_makeSet(voStr);

        var items = [];
        var state = { created: 0, names: [] };
        var i;

        for (i = 0; i < root.children.numItems; i++) {
            var it = root.children[i];
            if (!AFP_isBin(it) && known[it.name] !== 1) {
                items.push(it);
            }
        }

        var moved = 0;
        var failed = 0;
        var skipped = 0;
        var counts = {};

        for (i = 0; i < items.length; i++) {
            var item = items[i];

            if (AFP_isBin(item) || known[item.name] === 1) {
                skipped++;
                continue;
            }

            var isSeq = false;
            try { isSeq = item.isSequence(); } catch (e1) {}
            var mediaPath = "";
            try { mediaPath = item.getMediaPath() || ""; } catch (e2) {}
            var lowItem = (item.name || "").toLowerCase();
            if (!isSeq && !mediaPath && !AFP_isSynthetic(lowItem)) {
                skipped++;
                continue;
            }

            var target = AFP_targetBin(item, sourceSet, voSet);
            var bin = AFP_getOrCreateBin(root, target, state);
            if (!bin) {
                failed++;
                continue;
            }
            // Adobe returns 0 on success, but some item types return
            // undefined even though the move succeeded. Only a thrown
            // exception or a real error code counts as failure.
            var moveResult;
            try {
                moveResult = item.moveBin(bin);
            } catch (eMove) {
                failed++;
                continue;
            }
            if (moveResult === 0 || moveResult === undefined ||
                moveResult === null || moveResult === true) {
                moved++;
                counts[target] = (counts[target] || 0) + 1;
            } else {
                failed++;
            }
        }

        var summary = [];
        for (var k in counts) {
            if (counts.hasOwnProperty(k)) { summary.push(k + ":" + counts[k]); }
        }
        return "OK:" + moved + "|" + failed + "|" + state.created + "|" + skipped + "|" + fixed + "|" +
               summary.join(",") + "|" + state.names.join(",");
    } catch (e) {
        return "ERR:" + e;
    }
}
