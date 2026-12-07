(function () {
  var screen = window.MAP_SCREEN || {
    layout: "tree",
    baseKey: "IDEAMAP_BASE",
    storageKey: "ideamap:k-masahiro116",
    savePath: "/save",
    fileLabel: "map.js",
    comment: "// アイデアマップの共有ベース。画面の「map.js に保存」がこのファイルを上書きする。"
  };
  var STORAGE_KEY = screen.storageKey;
  var GAP_X = 56;
  var GAP_Y = 14;
  var PAD = 36;
  var BRANCH_COLORS = [
    "#9a3412",
    "#0f766e",
    "#1d4e89",
    "#b45309",
    "#3f6212",
    "#0369a1",
    "#9f1239",
    "#115e59",
    "#7c2d12",
    "#44403c"
  ];

  var viewport = document.getElementById("viewport");
  var stage = document.getElementById("stage");
  var links = document.getElementById("links");
  var nodesEl = document.getElementById("nodes");
  var measure = document.getElementById("measure");
  var statusEl = document.getElementById("status");
  var pathEl = document.getElementById("path");
  var fieldLabel = document.getElementById("field-label");
  var fieldNote = document.getElementById("field-note");
  var addChildBtn = document.getElementById("add-child");
  var addSiblingBtn = document.getElementById("add-sibling");
  var deleteBtn = document.getElementById("delete");
  var foldBtn = document.getElementById("fold");
  var undoBtn = document.getElementById("undo");
  var redoBtn = document.getElementById("redo");
  var resetBtn = document.getElementById("reset");
  var panel = document.querySelector(".panel");
  var panelToggle = document.getElementById("panel-toggle");
  var linkBtn = document.getElementById("link-nodes");
  var linkNote = document.getElementById("link-note");
  var linkMode = false;
  var linkSourceId = "";

  var doc = null;
  var source = "base";
  var selectedId = "root";
  var undoStack = [];
  var redoStack = [];
  var editUndoArmed = true;
  var scale = 1;
  var panX = 24;
  var panY = 24;
  var fitted = false;
  var resetArmed = false;

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function fileKey() {
    return STORAGE_KEY + ":file";
  }

  function rememberFile(base) {
    localStorage.setItem(fileKey(), JSON.stringify(base));
  }

  function load() {
    var base = window[screen.baseKey];
    if (!base || !base.root) {
      statusEl.textContent = screen.fileLabel + " を読み込めませんでした。";
      return;
    }
    var currentFile = JSON.stringify(base);
    var seenFile = localStorage.getItem(fileKey());
    if (seenFile !== currentFile) {
      localStorage.removeItem(STORAGE_KEY);
      rememberFile(base);
      doc = clone(base);
      source = "base";
      return;
    }
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var draft = JSON.parse(raw);
        if (draft && draft.version === 1 && draft.root && draft.root.id) {
          doc = draft;
          source = "draft";
          return;
        }
      }
    } catch (error) {
      localStorage.removeItem(STORAGE_KEY);
    }
    doc = clone(base);
    source = "base";
  }

  function find(id, node) {
    node = node || doc.root;
    if (node.id === id) return node;
    var children = node.children || [];
    for (var i = 0; i < children.length; i++) {
      var found = find(id, children[i]);
      if (found) return found;
    }
    return null;
  }

  function findParent(id, node) {
    node = node || doc.root;
    var children = node.children || [];
    for (var i = 0; i < children.length; i++) {
      if (children[i].id === id) return node;
      var found = findParent(id, children[i]);
      if (found) return found;
    }
    return null;
  }

  function visibleChildren(node) {
    if (node.collapsed) return [];
    return node.children || [];
  }

  function pathOf(id) {
    var names = [];
    var current = find(id);
    while (current) {
      names.unshift(current.label || "（無題）");
      current = findParent(current.id);
    }
    return names.join(" / ");
  }

  function saveDraft() {
    source = "draft";
    localStorage.setItem(STORAGE_KEY, JSON.stringify(doc));
    updateStatus();
  }

  function updateStatus() {
    if (source === "draft") {
      statusEl.textContent = "ブラウザの下書きです。「" + screen.fileLabel + " に保存」でファイルへ書き込まれます。";
    } else {
      statusEl.textContent = "リポジトリのベース（" + screen.fileLabel + "）を表示しています。";
    }
    undoBtn.disabled = undoStack.length === 0;
    redoBtn.disabled = redoStack.length === 0;
  }

  function pushUndo() {
    undoStack.push(JSON.stringify(doc));
    if (undoStack.length > 50) undoStack.shift();
    redoStack = [];
    editUndoArmed = true;
  }

  function restore(snapshot) {
    doc = JSON.parse(snapshot);
    if (!find(selectedId)) selectedId = doc.root.id;
    saveDraft();
    renderGraph();
    syncPanel();
  }

  function undo() {
    if (!undoStack.length) return;
    redoStack.push(JSON.stringify(doc));
    restore(undoStack.pop());
  }

  function redo() {
    if (!redoStack.length) return;
    undoStack.push(JSON.stringify(doc));
    restore(redoStack.pop());
  }

  function makeNodeElement(node, box) {
    var button = document.createElement("button");
    button.type = "button";
    button.className = "node" + (node.id === doc.root.id ? " is-root" : "");
    button.dataset.id = node.id;
    button.style.width = box.w + "px";
    button.style.setProperty("--branch", box.color);
    button.title = node.note || "";
    button.setAttribute("aria-pressed", node.id === selectedId ? "true" : "false");
    if (node.id === selectedId) button.classList.add("is-selected");
    if (box.side === "left") button.classList.add("is-left");
    if (box.topic) button.classList.add("is-topic");
    if (box.shared) button.classList.add("is-shared");

    var label = document.createElement("span");
    label.className = "node-label";
    label.textContent = node.label || "（無題）";
    button.appendChild(label);

    if (node.note) {
      var note = document.createElement("span");
      note.className = "node-note";
      note.textContent = node.note;
      button.appendChild(note);
    }
    if ((node.children || []).length) {
      var fold = document.createElement("span");
      fold.className = "fold";
      fold.dataset.fold = "1";
      fold.textContent = node.collapsed ? String(node.children.length) : "−";
      fold.title = node.collapsed ? "枝を開く" : "枝を閉じる";
      button.appendChild(fold);
    }
    return button;
  }

  function renderGraph() {
    if (screen.layout === "flow") {
      flattenFlowLanes();
      inheritFlowSides();
      pruneFlowLinks();
    }
    var boxes = new Map();

    function prepare(node, color, depth, inShared) {
      depth = depth || 0;
      var topic = (screen.layout === "bubble" && depth === 1 && (node.side === "left" || node.side === "right")) || (screen.layout === "flow" && depth === 1);
      var shared = screen.layout === "bubble" && (node.side === "shared" || inShared);
      var width = node.id === doc.root.id ? 220 : (topic ? 208 : 188);
      var probe = makeNodeElement(node, { w: width, color: color, topic: topic, shared: shared, side: node.side === "left" ? "left" : "" });
      measure.appendChild(probe);
      var height = probe.offsetHeight;
      probe.remove();
      boxes.set(node.id, { w: width, h: height, color: color, x: 0, y: 0, subtreeH: 0, topic: topic, shared: shared });
      var children = visibleChildren(node);
      for (var i = 0; i < children.length; i++) {
        var childColor = color;
        if (node.id === doc.root.id) {
          if (screen.layout === "bubble") {
            if (children[i].side === "left") childColor = "#9a3412";
            else if (children[i].side === "right") childColor = "#1d4e89";
            else childColor = "#3f6212";
          } else if (screen.layout === "flow") childColor = "#44403c";
          else childColor = BRANCH_COLORS[i % BRANCH_COLORS.length];
        } else if (screen.layout === "flow" && depth === 1) {
          childColor = children[i].side === "right" ? "#1d4e89" : "#9a3412";
        }
        prepare(children[i], childColor, depth + 1, shared);
      }
      if (!children.length) {
        boxes.get(node.id).subtreeH = height;
        return;
      }
      var sum = 0;
      for (var j = 0; j < children.length; j++) sum += boxes.get(children[j].id).subtreeH;
      sum += GAP_Y * (children.length - 1);
      boxes.get(node.id).subtreeH = Math.max(height, sum);
    }

    function place(node, anchorX, yTop, direction) {
      direction = direction || 1;
      var box = boxes.get(node.id);
      var children = visibleChildren(node);
      box.x = direction === 1 ? anchorX : anchorX - box.w;
      if (!children.length) {
        box.y = yTop;
        return;
      }
      var sum = 0;
      for (var i = 0; i < children.length; i++) sum += boxes.get(children[i].id).subtreeH;
      sum += GAP_Y * (children.length - 1);
      var cursor = yTop + (box.subtreeH - sum) / 2;
      for (var k = 0; k < children.length; k++) {
        var childAnchor = direction === 1 ? box.x + box.w + GAP_X : box.x - GAP_X;
        place(children[k], childAnchor, cursor, direction);
        cursor += boxes.get(children[k].id).subtreeH + GAP_Y;
      }
      box.y = yTop + (box.subtreeH - box.h) / 2;
    }

    function shiftTree(node, dx, dy) {
      var box = boxes.get(node.id);
      box.x += dx;
      box.y += dy;
      visibleChildren(node).forEach(function (child) { shiftTree(child, dx, dy); });
    }

    function markSide(node, side) {
      boxes.get(node.id).side = side;
      visibleChildren(node).forEach(function (child) { markSide(child, side); });
    }

    function layoutMind() {
      var rootBox = boxes.get(doc.root.id);
      var children = visibleChildren(doc.root);
      var right = [];
      var left = [];
      for (var i = 0; i < children.length; i++) {
        var side = children[i].side === "left" ? "left" : "right";
        if (children[i].side !== "left" && children[i].side !== "right") side = i % 2 === 0 ? "right" : "left";
        (side === "left" ? left : right).push(children[i]);
        markSide(children[i], side);
      }
      function stackHeight(list) {
        if (!list.length) return 0;
        var sum = 0;
        for (var n = 0; n < list.length; n++) sum += boxes.get(list[n].id).subtreeH;
        return sum + GAP_Y * (list.length - 1);
      }
      var rightH = stackHeight(right);
      var leftH = stackHeight(left);
      var blockH = Math.max(rightH, leftH, rootBox.h);
      var cursor = (blockH - rightH) / 2;
      for (var r = 0; r < right.length; r++) {
        place(right[r], 0, cursor, 1);
        cursor += boxes.get(right[r].id).subtreeH + GAP_Y;
      }
      cursor = (blockH - leftH) / 2;
      for (var l = 0; l < left.length; l++) {
        place(left[l], 0, cursor, -1);
        cursor += boxes.get(left[l].id).subtreeH + GAP_Y;
      }
      rootBox.x = left.length ? GAP_X : 0;
      rootBox.y = (blockH - rootBox.h) / 2;
      if (right.length) {
        right.forEach(function (node) {
          shiftTree(node, rootBox.x + rootBox.w + GAP_X, 0);
        });
      }
      var minX = Infinity;
      var minY = Infinity;
      boxes.forEach(function (box) {
        minX = Math.min(minX, box.x);
        minY = Math.min(minY, box.y);
      });
      boxes.forEach(function (box) {
        box.x += PAD - minX;
        box.y += PAD - minY;
      });
    }

    function columnHeight(node) {
      var box = boxes.get(node.id);
      var children = visibleChildren(node);
      var height = box.h;
      for (var i = 0; i < children.length; i++) height += GAP_Y + columnHeight(children[i]);
      return height;
    }

    function columnWidth(node) {
      var box = boxes.get(node.id);
      var width = box.w;
      visibleChildren(node).forEach(function (child) {
        width = Math.max(width, columnWidth(child));
      });
      return width;
    }

    function placeColumn(node, centerX, yTop) {
      var box = boxes.get(node.id);
      box.x = centerX - box.w / 2;
      box.y = yTop;
      var cursor = yTop + box.h + GAP_Y;
      visibleChildren(node).forEach(function (child) {
        placeColumn(child, centerX, cursor);
        cursor += columnHeight(child) + GAP_Y;
      });
    }

    function tagBubble(node, kind, topicNode) {
      var box = boxes.get(node.id);
      box.side = kind === "left" ? "left" : (kind === "right" ? "right" : "shared");
      box.topic = node === topicNode;
      box.shared = kind === "shared";
      visibleChildren(node).forEach(function (child) { tagBubble(child, kind, topicNode); });
    }

    function layoutBubble() {
      var rootBox = boxes.get(doc.root.id);
      var children = visibleChildren(doc.root);
      var leftTopic = null;
      var rightTopic = null;
      var shared = [];
      for (var i = 0; i < children.length; i++) {
        if (children[i].side === "left" && !leftTopic) leftTopic = children[i];
        else if (children[i].side === "right" && !rightTopic) rightTopic = children[i];
        else shared.push(children[i]);
      }
      if (leftTopic) {
        tagBubble(leftTopic, "left", leftTopic);
        place(leftTopic, 0, 0, -1);
      }
      if (rightTopic) {
        tagBubble(rightTopic, "right", rightTopic);
        place(rightTopic, 0, 0, 1);
      }
      shared.forEach(function (node) { tagBubble(node, "shared", null); });
      var sharedW = 0;
      var sharedH = 0;
      shared.forEach(function (node) {
        sharedW = Math.max(sharedW, columnWidth(node));
        if (sharedH) sharedH += GAP_Y;
        sharedH += columnHeight(node);
      });
      var mid = Math.max(
        leftTopic ? boxes.get(leftTopic.id).subtreeH : 0,
        rightTopic ? boxes.get(rightTopic.id).subtreeH : 0,
        sharedH,
        rootBox.h
      );
      if (leftTopic) {
        var leftBox = boxes.get(leftTopic.id);
        shiftTree(leftTopic, -(sharedW / 2) - GAP_X - (leftBox.x + leftBox.w), (mid - leftBox.subtreeH) / 2);
      }
      if (rightTopic) {
        var rightBox = boxes.get(rightTopic.id);
        shiftTree(rightTopic, (sharedW / 2) + GAP_X - rightBox.x, (mid - rightBox.subtreeH) / 2);
      }
      var cursor = (mid - sharedH) / 2;
      shared.forEach(function (node) {
        placeColumn(node, 0, cursor);
        cursor += columnHeight(node) + GAP_Y;
      });
      rootBox.x = -rootBox.w / 2;
      rootBox.y = -rootBox.h - GAP_Y * 2;
      var minX = Infinity;
      var minY = Infinity;
      boxes.forEach(function (box) {
        minX = Math.min(minX, box.x);
        minY = Math.min(minY, box.y);
      });
      boxes.forEach(function (box) {
        box.x += PAD - minX;
        box.y += PAD - minY;
      });
    }

    measure.textContent = "";
    prepare(doc.root, "#fdba74", 0, false);
    function layoutFlow() {
      var rootBox = boxes.get(doc.root.id);
      var cases = visibleChildren(doc.root);
      var rowGap = GAP_Y * 3;
      var cursor = 0;
      cases.forEach(function (caseNode) {
        var caseBox = boxes.get(caseNode.id);
        var lefts = [];
        var rights = [];
        visibleChildren(caseNode).forEach(function (child) {
          if (child.side === "right") rights.push(child);
          else lefts.push(child);
        });
        lefts.forEach(function (node) { markSide(node, "left"); });
        rights.forEach(function (node) { markSide(node, "right"); });
        caseBox.topic = true;
        function stackHeight(list) {
          var sum = 0;
          for (var n = 0; n < list.length; n++) {
            if (n) sum += GAP_Y;
            sum += boxes.get(list[n].id).subtreeH;
          }
          return sum;
        }
        var leftH = stackHeight(lefts);
        var rightH = stackHeight(rights);
        var rowH = Math.max(caseBox.h, leftH, rightH, 1);
        var ly = cursor + (rowH - leftH) / 2;
        lefts.forEach(function (node) {
          place(node, 0, ly, -1);
          ly += boxes.get(node.id).subtreeH + GAP_Y;
        });
        var ry = cursor + (rowH - rightH) / 2;
        rights.forEach(function (node) {
          place(node, 0, ry, 1);
          ry += boxes.get(node.id).subtreeH + GAP_Y;
        });
        caseBox.x = -caseBox.w / 2;
        caseBox.y = cursor + (rowH - caseBox.h) / 2;
        lefts.forEach(function (node) { shiftTree(node, caseBox.x - GAP_X, 0); });
        rights.forEach(function (node) { shiftTree(node, caseBox.x + caseBox.w + GAP_X, 0); });
        cursor += rowH + rowGap;
      });
      rootBox.x = -rootBox.w / 2;
      rootBox.y = -rootBox.h - GAP_Y * 2;
      var minX = Infinity;
      var minY = Infinity;
      boxes.forEach(function (box) {
        minX = Math.min(minX, box.x);
        minY = Math.min(minY, box.y);
      });
      boxes.forEach(function (box) {
        box.x += PAD - minX;
        box.y += PAD - minY;
      });
    }

    if (screen.layout === "mind") layoutMind();
    else if (screen.layout === "flow") layoutFlow();
    else if (screen.layout === "bubble") layoutBubble();
    else place(doc.root, PAD, PAD, 1);

    var maxX = 0;
    var maxY = 0;
    boxes.forEach(function (box) {
      maxX = Math.max(maxX, box.x + box.w);
      maxY = Math.max(maxY, box.y + box.h);
    });
    var width = maxX + PAD;
    var height = maxY + PAD;
    stage.style.width = width + "px";
    stage.style.height = height + "px";
    links.setAttribute("width", width);
    links.setAttribute("height", height);
    links.setAttribute("viewBox", "0 0 " + width + " " + height);

    links.textContent = "";
    function drawLinks(node) {
      var children = visibleChildren(node);
      var parent = boxes.get(node.id);
      for (var i = 0; i < children.length; i++) {
        var child = boxes.get(children[i].id);
        if (screen.layout === "bubble" || screen.layout === "flow") {
          connectBoxes(parent, child, child.color);
          drawLinks(children[i]);
          continue;
        }
        var toLeft = child.x + child.w <= parent.x;
        var x1 = toLeft ? parent.x : parent.x + parent.w;
        var y1 = parent.y + parent.h / 2;
        var x2 = toLeft ? child.x + child.w : child.x;
        var y2 = child.y + child.h / 2;
        var bend = Math.max(28, Math.abs(x2 - x1) / 2);
        var c1 = toLeft ? x1 - bend : x1 + bend;
        var c2 = toLeft ? x2 + bend : x2 - bend;
        var path = document.createElementNS("http://www.w3.org/2000/svg", "path");
        path.setAttribute("class", "link");
        path.setAttribute("d", "M " + x1 + " " + y1 + " C " + c1 + " " + y1 + ", " + c2 + " " + y2 + ", " + x2 + " " + y2);
        path.setAttribute("stroke", child.color);
        path.setAttribute("opacity", "0.7");
        links.appendChild(path);
        drawLinks(children[i]);
      }
    }
    function drawCurve(x1, y1, x2, y2, color, vertical, className) {
      var path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      var bend = vertical ? Math.max(18, Math.abs(y2 - y1) / 2) : Math.max(28, Math.abs(x2 - x1) / 2);
      var d = vertical
        ? "M " + x1 + " " + y1 + " C " + x1 + " " + (y1 + bend) + ", " + x2 + " " + (y2 - bend) + ", " + x2 + " " + y2
        : "M " + x1 + " " + y1 + " C " + (x2 < x1 ? x1 - bend : x1 + bend) + " " + y1 + ", " + (x2 < x1 ? x2 + bend : x2 - bend) + " " + y2 + ", " + x2 + " " + y2;
      path.setAttribute("class", className ? "link " + className : "link");
      path.setAttribute("d", d);
      path.setAttribute("stroke", color);
      path.setAttribute("opacity", "0.7");
      links.appendChild(path);
    }

    function connectBoxes(from, to, color, className) {
      var stacked = to.y >= from.y + from.h - 1 && to.x < from.x + from.w && to.x + to.w > from.x;
      if (stacked) {
        drawCurve(from.x + from.w / 2, from.y + from.h, to.x + to.w / 2, to.y, color, true, className);
        return;
      }
      var toLeft = to.x + to.w <= from.x;
      var x1 = toLeft ? from.x : from.x + from.w;
      var y1 = from.y + from.h / 2;
      var x2 = toLeft ? to.x + to.w : to.x;
      var y2 = to.y + to.h / 2;
      drawCurve(x1, y1, x2, y2, color, false, className);
    }

    function drawFlowExtraLinks() {
      (doc.links || []).forEach(function (link) {
        var from = boxes.get(link.from);
        var to = boxes.get(link.to);
        if (!from || !to) return;
        connectBoxes(from, to, from.color, "is-extra");
      });
    }

    function drawBubbleLinks() {
      var children = visibleChildren(doc.root);
      var leftTopic = null;
      var rightTopic = null;
      var shared = [];
      for (var i = 0; i < children.length; i++) {
        if (children[i].side === "left" && !leftTopic) leftTopic = children[i];
        else if (children[i].side === "right" && !rightTopic) rightTopic = children[i];
        else shared.push(children[i]);
      }
      shared.forEach(function (node) {
        var from = boxes.get(node.id);
        if (leftTopic) connectBoxes(from, boxes.get(leftTopic.id), from.color);
        if (rightTopic) connectBoxes(from, boxes.get(rightTopic.id), from.color);
        drawLinks(node);
      });
      if (leftTopic) drawLinks(leftTopic);
      if (rightTopic) drawLinks(rightTopic);
    }

    if (screen.layout === "bubble") drawBubbleLinks();
    else if (screen.layout === "flow") {
      visibleChildren(doc.root).forEach(function (node) { drawLinks(node); });
      drawFlowExtraLinks();
    }
    else drawLinks(doc.root);

    nodesEl.textContent = "";
    function drawNodes(node) {
      var box = boxes.get(node.id);
      var element = makeNodeElement(node, box);
      element.style.left = box.x + "px";
      element.style.top = box.y + "px";
      nodesEl.appendChild(element);
      visibleChildren(node).forEach(drawNodes);
    }
    drawNodes(doc.root);

    if (!fitted) {
      fitted = true;
      showReadable();
    } else {
      applyTransform();
    }
  }

  function showReadable() {
    var width = stage.offsetWidth || 1;
    var height = stage.offsetHeight || 1;
    var viewW = viewport.clientWidth;
    var viewH = viewport.clientHeight;
    if (screen.layout === "bubble" || screen.layout === "flow") {
      scale = Math.min(1, (viewW - 32) / width, (viewH - 32) / height);
      if (!isFinite(scale) || scale <= 0) scale = 1;
      panX = Math.max(12, (viewW - width * scale) / 2);
      panY = Math.max(12, (viewH - height * scale) / 2);
      applyTransform();
      return;
    }
    if (screen.layout === "mind") {
      scale = Math.min(1, (viewW - 32) / width, (viewH - 32) / height);
      if (!isFinite(scale) || scale <= 0) scale = 1;
      var rootEl = nodesEl.querySelector(".node.is-root");
      var cx = rootEl ? rootEl.offsetLeft + rootEl.offsetWidth / 2 : width / 2;
      var cy = rootEl ? rootEl.offsetTop + rootEl.offsetHeight / 2 : height / 2;
      panX = viewW / 2 - cx * scale;
      panY = viewH / 2 - cy * scale;
      applyTransform();
      return;
    }
    scale = Math.min(1, (viewW - 32) / width);
    if (!isFinite(scale) || scale <= 0) scale = 1;
    var root = nodesEl.querySelector(".node.is-root");
    var rootMid = root ? root.offsetTop + root.offsetHeight / 2 : stage.offsetHeight / 2;
    panX = 16;
    panY = Math.max(16, viewH / 2 - rootMid * scale);
    applyTransform();
  }

  function applyTransform() {
    stage.style.transform = "translate(" + panX + "px, " + panY + "px) scale(" + scale + ")";
  }

  function fit() {
    var width = stage.offsetWidth || 1;
    var height = stage.offsetHeight || 1;
    var viewW = viewport.clientWidth;
    var viewH = viewport.clientHeight;
    scale = Math.min(viewW / (width + 24), viewH / (height + 24), 1);
    if (!isFinite(scale) || scale <= 0) scale = 1;
    panX = Math.max(12, (viewW - width * scale) / 2);
    panY = Math.max(12, (viewH - height * scale) / 2);
    applyTransform();
  }

  function zoomAt(clientX, clientY, factor) {
    var rect = viewport.getBoundingClientRect();
    var mx = clientX - rect.left;
    var my = clientY - rect.top;
    var next = Math.min(2.2, Math.max(0.25, scale * factor));
    var worldX = (mx - panX) / scale;
    var worldY = (my - panY) / scale;
    scale = next;
    panX = mx - worldX * scale;
    panY = my - worldY * scale;
    applyTransform();
  }

  function syncPanel() {
    var node = find(selectedId) || doc.root;
    selectedId = node.id;
    fieldLabel.value = node.label || "";
    fieldNote.value = node.note || "";
    pathEl.textContent = pathOf(node.id);
    var parent = findParent(node.id);
    deleteBtn.disabled = node.id === doc.root.id;
    var bubbleTopic = screen.layout === "bubble" && parent && parent.id === doc.root.id && (node.side === "left" || node.side === "right");
    addChildBtn.disabled = false;
    addSiblingBtn.disabled = node.id === doc.root.id || bubbleTopic;
    var childCount = (node.children || []).length;
    foldBtn.disabled = childCount === 0;
    foldBtn.textContent = node.collapsed ? "枝を開く" : "枝を閉じる";
    if (linkBtn) {
      linkBtn.disabled = screen.layout !== "flow" || node.id === doc.root.id;
      linkBtn.textContent = linkMode ? "つなぐのをやめる" : "つなぐ";
      if (linkNote) linkNote.textContent = flowLinkNote(node);
    }
    markSelected();
    updateStatus();
  }

  function markSelected() {
    var buttons = nodesEl.querySelectorAll(".node");
    for (var i = 0; i < buttons.length; i++) {
      var on = buttons[i].dataset.id === selectedId;
      buttons[i].classList.toggle("is-selected", on);
      buttons[i].setAttribute("aria-pressed", on ? "true" : "false");
    }
  }

  function newNode() {
    var id = "n" + doc.nextId;
    doc.nextId += 1;
    return { id: id, label: "新しいノード", note: "", children: [] };
  }

  function bubbleChildKind(root) {
    var hasLeft = false;
    var hasRight = false;
    (root.children || []).forEach(function (child) {
      if (child.side === "left") hasLeft = true;
      else if (child.side === "right") hasRight = true;
    });
    if (!hasLeft) return "left";
    if (!hasRight) return "right";
    return "shared";
  }

  function flowRole(node) {
    if (!node || screen.layout !== "flow") return "";
    if (node.id === doc.root.id) return "root";
    var side = inheritedFlowSide(node);
    if (side === "left") return "cause";
    if (side === "right") return "effect";
    var parent = findParent(node.id);
    if (parent && parent.id === doc.root.id) return "case";
    return "";
  }

  function inheritedFlowSide(node) {
    var current = node;
    while (current && current.id !== doc.root.id) {
      if (current.side === "left" || current.side === "right") return current.side;
      current = findParent(current.id);
    }
    return "";
  }

  function inheritFlowSides() {
    function walk(node, side) {
      var next = side;
      if (node.side === "left" || node.side === "right") next = node.side;
      else if (next === "left" || next === "right") node.side = next;
      (node.children || []).forEach(function (child) { walk(child, next); });
    }
    (doc.root.children || []).forEach(function (caseNode) { walk(caseNode, ""); });
  }

  function flattenFlowLanes() {
    (doc.root.children || []).forEach(function (caseNode) {
      if (caseNode.side === "left" || caseNode.side === "right") return;
      var next = [];
      var changed = false;
      (caseNode.children || []).forEach(function (child) {
        var lane = (child.label === "原因" && child.side === "left") || (child.label === "結果" && child.side === "right");
        if (!lane) {
          next.push(child);
          return;
        }
        changed = true;
        (child.children || []).forEach(function (leaf) {
          if (leaf.side !== "left" && leaf.side !== "right") leaf.side = child.side;
          next.push(leaf);
        });
      });
      if (changed) caseNode.children = next;
    });
  }

  function sameFlowLink(link, aId, bId) {
    return (link.from === aId && link.to === bId) || (link.from === bId && link.to === aId);
  }

  function flowTreeEdge(a, b) {
    if (!a || !b) return false;
    var parentA = findParent(a.id);
    var parentB = findParent(b.id);
    return (parentA && parentA.id === b.id) || (parentB && parentB.id === a.id);
  }

  function pruneFlowLinks() {
    if (!doc.links) return;
    var seen = {};
    doc.links = doc.links.filter(function (link) {
      if (!link || !link.from || !link.to || link.from === link.to) return false;
      var from = find(link.from);
      var to = find(link.to);
      if (!from || !to) return false;
      if (from.id === doc.root.id || to.id === doc.root.id) return false;
      if (flowTreeEdge(from, to)) return false;
      var key = link.from < link.to ? link.from + ">" + link.to : link.to + ">" + link.from;
      if (seen[key]) return false;
      seen[key] = true;
      return true;
    });
  }

  function linkedNodeNames(node) {
    var names = [];
    (doc.links || []).forEach(function (link) {
      var otherId = link.from === node.id ? link.to : (link.to === node.id ? link.from : "");
      if (!otherId) return;
      var other = find(otherId);
      if (other) names.push(other.label || "（無題）");
    });
    return names;
  }

  function flowLinkNote(node) {
    if (!node || node.id === doc.root.id) return "";
    if (linkMode && linkSourceId === node.id) return "つなぎ先のノードをクリック。すでにつながっている相手をもう一度選ぶと外れます。";
    var role = flowRole(node);
    var base = "";
    if (role === "cause") base = "左側の原因です。原因どうしをつなぐと、左でまとまります。";
    else if (role === "effect") base = "右側の結果です。結果どうしをつなぐと、右でまとまります。";
    else if (role === "case") base = "中央の校則です。原因、結果、ほかの校則ともつなぎます。";
    var names = linkedNodeNames(node);
    if (!names.length) return base;
    return base + "つながっている: " + names.join("、");
  }

  function toggleFlowLink(a, b) {
    doc.links = doc.links || [];
    var index = -1;
    for (var i = 0; i < doc.links.length; i++) {
      if (sameFlowLink(doc.links[i], a.id, b.id)) index = i;
    }
    if (index >= 0) {
      doc.links.splice(index, 1);
      return false;
    }
    doc.links.push({ from: a.id, to: b.id });
    return true;
  }

  function dropFlowLinks(node) {
    if (!doc.links || !node) return;
    var ids = {};
    function mark(current) {
      ids[current.id] = true;
      (current.children || []).forEach(mark);
    }
    mark(node);
    doc.links = doc.links.filter(function (link) {
      return !ids[link.from] && !ids[link.to];
    });
  }

  function rehomeFlowLeaves(caseNode) {
    if (!doc.links || !doc.links.length || flowRole(caseNode) !== "case") return;
    var moves = [];
    (caseNode.children || []).forEach(function (leaf) {
      if (leaf.side !== "left" && leaf.side !== "right") return;
      var targetId = "";
      doc.links.forEach(function (link) {
        if (targetId) return;
        var otherId = link.from === leaf.id ? link.to : (link.to === leaf.id ? link.from : "");
        if (!otherId || otherId === caseNode.id) return;
        var other = find(otherId);
        if (other && flowRole(other) === "case") targetId = other.id;
      });
      if (targetId) moves.push({ leaf: leaf, targetId: targetId });
    });
    moves.forEach(function (move) {
      var target = find(move.targetId);
      if (!target || flowRole(target) !== "case") return;
      var oldParent = findParent(move.leaf.id);
      if (!oldParent) return;
      oldParent.children = oldParent.children.filter(function (child) { return child.id !== move.leaf.id; });
      target.children = target.children || [];
      target.children.push(move.leaf);
      doc.links = doc.links.filter(function (link) {
        return !sameFlowLink(link, move.leaf.id, move.targetId);
      });
    });
  }

  function flowCaseLanes(caseNode) {
    var hasLeft = false;
    var hasRight = false;
    (caseNode.children || []).forEach(function (child) {
      if (child.side === "left") hasLeft = true;
      else if (child.side === "right") hasRight = true;
    });
    return { hasLeft: hasLeft, hasRight: hasRight };
  }

  function newFlowItem(side) {
    var node = newNode();
    node.label = side === "right" ? "新しい結果" : "新しい原因";
    node.note = "";
    node.side = side === "right" ? "right" : "left";
    return node;
  }

  function newFlowCase() {
    var caseNode = newNode();
    caseNode.label = "新しい校則";
    caseNode.note = "";
    caseNode.side = "case";
    caseNode.children = [];
    return caseNode;
  }

  function finishNewNode(node) {
    selectedId = node.id;
    saveDraft();
    renderGraph();
    syncPanel();
    fieldLabel.focus();
    fieldLabel.select();
  }

  function mindSide(root) {
    var rights = 0;
    var lefts = 0;
    (root.children || []).forEach(function (child) {
      if (child.side === "left") lefts += 1;
      else rights += 1;
    });
    return rights <= lefts ? "right" : "left";
  }

  function setCollapsed(node, collapsed) {
    if (collapsed) node.collapsed = true;
    else delete node.collapsed;
  }

  function toggleCollapsed(id) {
    var node = find(id);
    if (!node || !(node.children || []).length) return;
    pushUndo();
    setCollapsed(node, !node.collapsed);
    saveDraft();
    renderGraph();
    syncPanel();
  }

  function addChild() {
    var parent = find(selectedId);
    if (!parent) return;
    if (screen.layout === "flow" && parent.id === doc.root.id) {
      pushUndo();
      parent.children = parent.children || [];
      setCollapsed(parent, false);
      var caseNode = newFlowCase();
      parent.children.push(caseNode);
      finishNewNode(caseNode);
      return;
    }
    if (screen.layout === "flow" && flowRole(parent) === "case") {
      pushUndo();
      parent.children = parent.children || [];
      setCollapsed(parent, false);
      var lanes = flowCaseLanes(parent);
      var item = newFlowItem(!lanes.hasLeft ? "left" : (!lanes.hasRight ? "right" : "left"));
      parent.children.push(item);
      finishNewNode(item);
      return;
    }
    if (screen.layout === "flow" && (flowRole(parent) === "cause" || flowRole(parent) === "effect")) {
      pushUndo();
      parent.children = parent.children || [];
      setCollapsed(parent, false);
      var branched = newFlowItem(inheritedFlowSide(parent) === "right" ? "right" : "left");
      parent.children.push(branched);
      finishNewNode(branched);
      return;
    }
    var bubbleSide = null;
    if (screen.layout === "bubble" && parent.id === doc.root.id) bubbleSide = bubbleChildKind(parent);
    pushUndo();
    parent.children = parent.children || [];
    setCollapsed(parent, false);
    var node = newNode();
    if (bubbleSide) node.side = bubbleSide;
    else if (screen.layout === "mind" && parent.id === doc.root.id) node.side = mindSide(parent);
    parent.children.push(node);
    finishNewNode(node);
  }

  function addSibling() {
    var parent = findParent(selectedId);
    if (!parent) return;
    if (screen.layout === "flow") {
      var currentFlow = find(selectedId);
      var flowItemRole = flowRole(currentFlow);
      if (flowItemRole === "cause" || flowItemRole === "effect") {
        pushUndo();
        var beside = newFlowItem(inheritedFlowSide(currentFlow) === "right" ? "right" : "left");
        var atItem = -1;
        for (var c = 0; c < parent.children.length; c++) {
          if (parent.children[c].id === selectedId) atItem = c;
        }
        parent.children.splice(atItem + 1, 0, beside);
        finishNewNode(beside);
        return;
      }
      if (flowItemRole === "case") {
        pushUndo();
        var another = newFlowCase();
        var atCase = -1;
        for (var k = 0; k < parent.children.length; k++) {
          if (parent.children[k].id === selectedId) atCase = k;
        }
        parent.children.splice(atCase + 1, 0, another);
        finishNewNode(another);
        return;
      }
    }
    if (screen.layout === "bubble" && parent.id === doc.root.id) {
      var current = find(selectedId);
      if (!current || current.side === "left" || current.side === "right") return;
    }
    pushUndo();
    var node = newNode();
    if (screen.layout === "bubble" && parent.id === doc.root.id) node.side = "shared";
    else if (screen.layout === "mind" && parent.id === doc.root.id) {
      var current = find(selectedId);
      node.side = current && current.side === "left" ? "left" : "right";
    }
    var index = -1;
    for (var i = 0; i < parent.children.length; i++) {
      if (parent.children[i].id === selectedId) index = i;
    }
    parent.children.splice(index + 1, 0, node);
    selectedId = node.id;
    saveDraft();
    renderGraph();
    syncPanel();
    fieldLabel.focus();
    fieldLabel.select();
  }

  function deleteSelected() {
    if (selectedId === doc.root.id) return;
    var parent = findParent(selectedId);
    if (!parent) return;
    pushUndo();
    linkMode = false;
    if (screen.layout === "flow") {
      var removing = find(selectedId);
      var removingRole = flowRole(removing);
      if (removingRole === "case") rehomeFlowLeaves(removing);
      dropFlowLinks(removing);
    }
    parent.children = parent.children.filter(function (child) {
      return child.id !== selectedId;
    });
    selectedId = parent.id;
    saveDraft();
    renderGraph();
    syncPanel();
  }

  function editField(field, key) {
    if (editUndoArmed) {
      pushUndo();
      editUndoArmed = false;
    }
    var node = find(selectedId);
    if (!node) return;
    node[key] = field.value;
    if (key === "label") pathEl.textContent = pathOf(node.id);
    saveDraft();
    renderGraph();
    markSelected();
  }

  nodesEl.addEventListener("click", function (event) {
    var button = event.target.closest(".node");
    if (!button) return;
    if (event.target.closest("[data-fold]")) {
      toggleCollapsed(button.dataset.id);
      return;
    }
    if (linkMode) {
      if (button.dataset.id === linkSourceId) {
        linkMode = false;
        syncPanel();
        return;
      }
      var source = find(linkSourceId);
      var target = find(button.dataset.id);
      if (!source || !target || target.id === doc.root.id) {
        syncPanel();
        statusEl.textContent = "題名以外のノードをクリックしてください。";
        return;
      }
      if (flowTreeEdge(source, target)) {
        linkMode = false;
        selectedId = source.id;
        syncPanel();
        statusEl.textContent = "この二つは、もとからつながっています。";
        return;
      }
      pushUndo();
      var added = toggleFlowLink(source, target);
      linkMode = false;
      selectedId = source.id;
      editUndoArmed = true;
      saveDraft();
      renderGraph();
      syncPanel();
      statusEl.textContent = added ? "つなぎました。" : "接続を外しました。";
      return;
    }
    selectedId = button.dataset.id;
    editUndoArmed = true;
    syncPanel();
  });

  fieldLabel.addEventListener("input", function () { editField(fieldLabel, "label"); });
  fieldNote.addEventListener("input", function () { editField(fieldNote, "note"); });
  fieldLabel.addEventListener("blur", function () { editUndoArmed = true; });
  fieldNote.addEventListener("blur", function () { editUndoArmed = true; });

  addChildBtn.addEventListener("click", addChild);
  addSiblingBtn.addEventListener("click", addSibling);
  if (linkBtn) {
    linkBtn.addEventListener("click", function () {
      if (linkMode) {
        linkMode = false;
        syncPanel();
        return;
      }
      var node = find(selectedId);
      if (!node || node.id === doc.root.id) return;
      linkMode = true;
      linkSourceId = node.id;
      syncPanel();
      statusEl.textContent = "つなぎ先のノードをクリック";
    });
  }
  deleteBtn.addEventListener("click", deleteSelected);
  foldBtn.addEventListener("click", function () { toggleCollapsed(selectedId); });
  undoBtn.addEventListener("click", undo);
  redoBtn.addEventListener("click", redo);
  document.getElementById("fit").addEventListener("click", fit);

  function setPanelOpen(open) {
    panel.classList.toggle("is-hidden", !open);
    panelToggle.textContent = open ? "編集欄を隠す" : "編集欄";
    panelToggle.setAttribute("aria-expanded", open ? "true" : "false");
  }
  panelToggle.addEventListener("click", function () {
    setPanelOpen(panel.classList.contains("is-hidden"));
  });
  if (window.innerWidth < 1100) setPanelOpen(false);

  document.getElementById("export").addEventListener("click", function () {
    var button = document.getElementById("export");
    var text = screen.comment + "\n"
      + "window." + screen.baseKey + " = " + JSON.stringify(doc, null, 2) + ";\n";
    var url = (location.protocol === "http:" || location.protocol === "https:")
      ? new URL(screen.savePath, location.origin).href
      : "http://127.0.0.1:8765" + screen.savePath;
    button.disabled = true;
    fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=UTF-8" },
      body: text
    }).then(function (response) {
      if (!response.ok) throw new Error("save failed");
      return response.json();
    }).then(function (result) {
      window[screen.baseKey] = JSON.parse(JSON.stringify(doc));
      rememberFile(window[screen.baseKey]);
      statusEl.textContent = "保存しました。" + result.path;
    }).catch(function () {
      statusEl.textContent = "保存できませんでした。このフォルダで python3 serve.py を起動し、http://127.0.0.1:8765/ から開いてください。";
    }).finally(function () {
      button.disabled = false;
    });
  });

  resetBtn.addEventListener("click", function () {
    if (!resetArmed) {
      resetArmed = true;
      resetBtn.textContent = "もう一度押すと戻す";
      window.setTimeout(function () {
        resetArmed = false;
        resetBtn.textContent = "ベースに戻す";
      }, 6000);
      return;
    }
    resetArmed = false;
    resetBtn.textContent = "ベースに戻す";
    localStorage.removeItem(STORAGE_KEY);
    doc = clone(window[screen.baseKey]);
    rememberFile(window[screen.baseKey]);
    source = "base";
    selectedId = doc.root.id;
    undoStack = [];
    redoStack = [];
    fitted = false;
    renderGraph();
    syncPanel();
  });

  document.getElementById("editor").addEventListener("submit", function (event) {
    event.preventDefault();
  });

  var panning = false;
  var lastX = 0;
  var lastY = 0;
  viewport.addEventListener("pointerdown", function (event) {
    if (event.button !== 0) return;
    if (event.target.closest(".node")) return;
    event.preventDefault();
    panning = true;
    viewport.classList.add("is-panning");
    viewport.setPointerCapture(event.pointerId);
    lastX = event.clientX;
    lastY = event.clientY;
    var selection = window.getSelection();
    if (selection) selection.removeAllRanges();
  });
  viewport.addEventListener("selectstart", function (event) {
    event.preventDefault();
  });
  viewport.addEventListener("pointermove", function (event) {
    if (!panning) return;
    event.preventDefault();
    panX += event.clientX - lastX;
    panY += event.clientY - lastY;
    lastX = event.clientX;
    lastY = event.clientY;
    var selection = window.getSelection();
    if (selection) selection.removeAllRanges();
    applyTransform();
  });
  function endPan() {
    panning = false;
    viewport.classList.remove("is-panning");
  }
  viewport.addEventListener("pointerup", endPan);
  viewport.addEventListener("pointercancel", endPan);

  viewport.addEventListener("wheel", function (event) {
    event.preventDefault();
    var factor = event.deltaY < 0 ? 1.08 : 1 / 1.08;
    zoomAt(event.clientX, event.clientY, factor);
  }, { passive: false });

  document.addEventListener("keydown", function (event) {
    var typing = event.target.closest("input, textarea");
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z") {
      event.preventDefault();
      if (event.shiftKey) redo();
      else undo();
      return;
    }
    if (event.key === "Escape" && linkMode && !typing) {
      event.preventDefault();
      linkMode = false;
      syncPanel();
      return;
    }
    if (typing) return;
    if (event.key === "Backspace" || event.key === "Delete") {
      event.preventDefault();
      deleteSelected();
    }
  });

  load();
  if (!doc) return;
  selectedId = doc.root.id;
  renderGraph();
  syncPanel();
})();
