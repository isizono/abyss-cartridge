(function () {
  "use strict";

  if (window.top !== window.self) return;

  if (window.__abyssCartridgeInstalled) return;
  window.__abyssCartridgeInstalled = true;

  var WRAP_SELECTOR = "#hero, #intro, .layer-section, .layer-divider, .site-footer";

  var y = window.scrollY;
  var originalScrollHeight = document.documentElement.scrollHeight;
  var maxY = Math.max(0, originalScrollHeight - window.innerHeight);

  /* ---------------------------------------------------------------
   * 表: コンテンツ本体を fixed ラッパへ退避し、transform で駆動する
   * --------------------------------------------------------------- */
  var wrapper = document.createElement("div");
  wrapper.id = "abyss-cartridge-wrapper";
  Object.assign(wrapper.style, {
    position: "fixed",
    top: "0",
    left: "0",
    width: "100%",
    zIndex: "2",
    willChange: "transform",
  });

  var contentNodes = document.querySelectorAll(WRAP_SELECTOR);
  for (var i = 0; i < contentNodes.length; i++) {
    wrapper.appendChild(contentNodes[i]);
  }
  document.body.appendChild(wrapper);

  document.documentElement.style.overflow = "hidden";
  document.body.style.overflow = "hidden";

  /* window.scrollY は [Replaceable] な IDL 属性なので own property での
     shadow が効く。main.js の5箇所の scrollY 読み取りは全てこれ経由になる。 */
  try {
    Object.defineProperty(window, "scrollY", {
      get: function () { return y; },
      configurable: true,
    });
  } catch (err) {
    console.error("[abyss-cartridge] window.scrollY の再定義で例外が発生した", err);
  }
  (function verifyScrollYOverride() {
    var sentinel = y + 999991;
    var saved = y;
    y = sentinel;
    var ok = window.scrollY === sentinel;
    y = saved;
    if (!ok) {
      console.error("[abyss-cartridge] window.scrollY の再定義が反映されていない。DEPTH表示が壊れている可能性がある。");
    }
  })();

  /* documentElement.scrollHeight は退避後のbodyがほぼ空になり潰れるため、
     常に自前の originalScrollHeight を返す getter に差し替える。値そのものは
     recomputeExtent が随時更新する。 */
  try {
    Object.defineProperty(document.documentElement, "scrollHeight", {
      get: function () { return originalScrollHeight; },
      configurable: true,
    });
    if (document.documentElement.scrollHeight !== originalScrollHeight) {
      console.error("[abyss-cartridge] documentElement.scrollHeight の再定義が反映されていない。");
    }
  } catch (err) {
    console.error("[abyss-cartridge] documentElement.scrollHeight の再定義で例外が発生した", err);
  }

  if (typeof window.checkAscentCurse === "function") {
    window.removeEventListener("scroll", window.checkAscentCurse);
  } else {
    console.error("[abyss-cartridge] window.checkAscentCurse が見つからない。表側の呪い抑止が効いていない可能性がある。");
  }

  /* ---------------------------------------------------------------
   * 裏: 同一URLのiframeを実サイズで重ねる(vanillaなmain.jsのまま動く)
   * --------------------------------------------------------------- */
  var BACK_SCALE = 0.32;

  /* backWrapper は position:fixed だが transform を持たない。position:fixed な
     backFrame の containing block は(transformを持つ祖先がなければ)常に
     viewportなので、backWrapperにネストしてもbackFrameのwidth/height/scaleの
     計算は素のviewport基準のまま変わらない。枠線・ラベル・表示トグルは
     backWrapper側に集約し、backFrame自体にはtransformによる縮小のみを残す。
     backWrapperのサイズ(viewportのBACK_SCALE倍)は、この結果として縮小後の
     backFrameの見た目のサイズとちょうど一致する。 */
  var backWrapper = document.createElement("div");
  backWrapper.id = "abyss-cartridge-back-wrapper";
  Object.assign(backWrapper.style, {
    position: "fixed",
    right: "0",
    bottom: "0",
    width: (BACK_SCALE * 100) + "vw",
    height: (BACK_SCALE * 100) + "vh",
    zIndex: "999999",
    boxShadow: "0 0 0 3px #e23d3d, 0 6px 20px 4px rgba(0,0,0,0.75)",
    opacity: "0",
    /* pointer-events:none を外すと、カーソルがパネル上にある間のwheelが
       iframe内部のネイティブスクロールに直接吸われ、表側のwindowリスナーに
       一切届かなくなる(裏が勝手に動き出す)。可視化中も同様に外さない。
       inherited propertyなのでbackFrame/backLabelには個別指定しなくても伝わる。 */
    pointerEvents: "none",
    transition: "opacity 0.15s linear",
  });
  document.body.appendChild(backWrapper);

  var backFrame = document.createElement("iframe");
  backFrame.id = "abyss-cartridge-back";
  backFrame.src = location.href;
  Object.assign(backFrame.style, {
    position: "fixed",
    top: "0",
    left: "0",
    /* width/height は縮めない: iframeのレイアウトビューポートが変わると
       裏のscrollHeightが表のmaxYとずれる。縮小表示はtransform:scaleのみで行う。 */
    width: "100%",
    height: "100%",
    border: "none",
    transform: "scale(" + BACK_SCALE + ")",
    transformOrigin: "bottom right",
  });
  backWrapper.appendChild(backFrame);
  backFrame.addEventListener("error", function () {
    console.error("[abyss-cartridge] 裏iframeの読み込みに失敗した");
  });

  /* ラベルはbackFrameの後にappendして、常に不透明なiframeより上に描画されるようにする。 */
  var backLabel = document.createElement("div");
  backLabel.id = "abyss-cartridge-back-label";
  backLabel.textContent = "BACK";
  Object.assign(backLabel.style, {
    position: "absolute",
    top: "0",
    left: "0",
    padding: "2px 6px",
    font: "11px/1.4 monospace",
    color: "#fff",
    background: "#e23d3d",
  });
  backWrapper.appendChild(backLabel);

  /* backLabelと左右対称の右上に置く。backWrapper自体はpointerEvents:noneの
     ままにする(wheelがiframeへ吸われるのを防ぐ既存の措置を崩さない)ため、
     クリックを受けたいこの要素にだけ個別にpointerEvents:autoを与える。 */
  var backCloseButton = document.createElement("button");
  backCloseButton.id = "abyss-cartridge-back-close";
  backCloseButton.type = "button";
  backCloseButton.textContent = "×";
  backCloseButton.setAttribute("aria-label", "裏を閉じる");
  Object.assign(backCloseButton.style, {
    position: "absolute",
    top: "0",
    right: "0",
    width: "22px",
    height: "22px",
    margin: "0",
    padding: "0",
    border: "none",
    font: "13px/22px monospace",
    textAlign: "center",
    color: "#fff",
    background: "#e23d3d",
    cursor: "pointer",
    pointerEvents: "auto",
  });
  backCloseButton.addEventListener("click", function (e) {
    e.stopPropagation();
    hideBack();
  });
  backWrapper.appendChild(backCloseButton);

  function isBackVisible() {
    return backWrapper.style.opacity !== "0";
  }

  function showBack() {
    backWrapper.style.opacity = "1";
    return true;
  }

  function hideBack() {
    backWrapper.style.opacity = "0";
    return false;
  }

  function toggleBack() {
    return isBackVisible() ? hideBack() : showBack();
  }

  function backRect() {
    var frameCs = window.getComputedStyle(backFrame);
    return {
      visible: isBackVisible(),
      rect: backFrame.getBoundingClientRect(),
      transform: frameCs.transform,
      opacity: window.getComputedStyle(backWrapper).opacity,
      zIndex: window.getComputedStyle(backWrapper).zIndex,
    };
  }

  var backReady = false;
  var pendingY = null;

  function syncBack(targetY) {
    if (!backReady) {
      pendingY = targetY;
      return;
    }
    try {
      backFrame.contentWindow.scrollTo(0, targetY);
    } catch (err) {
      console.error("[abyss-cartridge] 裏iframeへのスクロール同期に失敗した", err);
    }
  }

  backFrame.addEventListener("load", function () {
    try {
      /* scroll-behavior:smooth のままだと scrollTo 直後に scrollY を読んでも
         アニメーション途中の値になる。 */
      backFrame.contentDocument.documentElement.style.scrollBehavior = "auto";
      /* 画像38枚の読み込みでビューポートより上のレイアウトが伸びると、
         ブラウザがスクロールアンカリングで scrollY を自動補正し、
         scrollTo で渡した値からずれる。 */
      backFrame.contentDocument.documentElement.style.overflowAnchor = "none";
    } catch (err) {
      console.error("[abyss-cartridge] 裏iframeのscrollBehavior設定に失敗した", err);
    }
    backReady = true;
    syncBack(pendingY !== null ? pendingY : y);
  });

  /* ---------------------------------------------------------------
   * 深度更新の一元経路: wheel/keyboard/touch/ナビは必ずここを通す
   * --------------------------------------------------------------- */
  function clamp(v, lo, hi) {
    return Math.min(Math.max(v, lo), hi);
  }

  function updateY(newY) {
    y = clamp(newY, 0, maxY);
    wrapper.style.transform = "translateY(" + (-y) + "px)";
    window.dispatchEvent(new Event("scroll"));
    /* 裏の深度追従は独立した不変条件。ここを何らかの条件分岐の内側に
       置くと、裏が現在の深度から外れて座標が飛ぶことがある。 */
    syncBack(y);
  }

  updateY(y);

  /* ---------------------------------------------------------------
   * 文書高さの再計測: フォント確定・画像確定・リサイズで真の高さが動く
   * --------------------------------------------------------------- */
  function recomputeExtent() {
    var measured = wrapper.offsetHeight;
    if (!measured) return;
    originalScrollHeight = measured;
    maxY = Math.max(0, originalScrollHeight - window.innerHeight);
    updateY(y);
  }

  var resizeTimer = null;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(recomputeExtent, 150);
  });

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(recomputeExtent).catch(function () {});
  }

  if (document.readyState === "complete") {
    requestAnimationFrame(recomputeExtent);
  } else {
    window.addEventListener("load", recomputeExtent);
  }

  /* ---------------------------------------------------------------
   * 入力: wheel
   * --------------------------------------------------------------- */
  function wheelDelta(e) {
    var d = e.deltaY;
    if (e.deltaMode === 1) d *= 16;
    else if (e.deltaMode === 2) d *= window.innerHeight;
    return d;
  }

  window.addEventListener("wheel", function (e) {
    e.preventDefault();
    updateY(y + wheelDelta(e));
  }, { passive: false });

  /* ---------------------------------------------------------------
   * 入力: キーボード(Space/PageUp/PageDown/矢印/Home/End)
   * --------------------------------------------------------------- */
  var LINE_STEP = 40;

  function isEditableTarget(el) {
    if (!el) return false;
    var tag = el.tagName;
    return tag === "INPUT" || tag === "TEXTAREA" || el.isContentEditable;
  }

  window.addEventListener("keydown", function (e) {
    if (isEditableTarget(e.target)) return;
    if (e.ctrlKey || e.altKey || e.metaKey) return;

    var pageStep = window.innerHeight * 0.9;
    switch (e.key) {
      case " ":
        e.preventDefault();
        updateY(y + (e.shiftKey ? -pageStep : pageStep));
        break;
      case "PageDown":
        e.preventDefault();
        updateY(y + pageStep);
        break;
      case "PageUp":
        e.preventDefault();
        updateY(y - pageStep);
        break;
      case "ArrowDown":
        e.preventDefault();
        updateY(y + LINE_STEP);
        break;
      case "ArrowUp":
        e.preventDefault();
        updateY(y - LINE_STEP);
        break;
      case "Home":
        e.preventDefault();
        updateY(0);
        break;
      case "End":
        e.preventDefault();
        updateY(maxY);
        break;
    }
  });

  /* ---------------------------------------------------------------
   * 入力: タッチ(1本指ドラッグ。慣性スクロールはなし)
   * --------------------------------------------------------------- */
  var touchLastY = null;

  window.addEventListener("touchstart", function (e) {
    if (e.touches.length !== 1) return;
    touchLastY = e.touches[0].clientY;
  }, { passive: true });

  window.addEventListener("touchmove", function (e) {
    if (touchLastY === null || e.touches.length !== 1) return;
    e.preventDefault();
    var currentY = e.touches[0].clientY;
    updateY(y + (touchLastY - currentY));
    touchLastY = currentY;
  }, { passive: false });

  window.addEventListener("touchend", function () {
    touchLastY = null;
  });

  /* ---------------------------------------------------------------
   * 入力: 深度ドット / 層ナビ / トップリンクのページ内ジャンプ
   * scrollToLayer はトップレベル関数宣言 = window の writable なプロパティ
   * なので上書きできる。ここを経由させたジャンプが上方向なら wheel の
   * 上スクロールと同じ扱いで裏に肩代わりさせる。
   * --------------------------------------------------------------- */
  window.scrollToLayer = function (n) {
    var el = document.getElementById("layer-" + n);
    if (!el) return;
    updateY(y + el.getBoundingClientRect().top);
  };

  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a.layer-nav-btn, a[href='#']");
    if (!a) return;
    e.preventDefault();
    var href = a.getAttribute("href");
    if (href === "#") {
      updateY(0);
      return;
    }
    var el = document.getElementById(href.slice(1));
    if (el) updateY(y + el.getBoundingClientRect().top);
  }, true);

  /* ---------------------------------------------------------------
   * 拡張ツールバーボタン: service worker → isolated-bridge.js経由の
   * postMessageで届く。ページ内の他スクリプトからも見えるチャネルなので、
   * 専用マーカー(source)を検証してから処理する。文字列はisolated-bridge.js
   * と一致させること。
   * --------------------------------------------------------------- */
  var BRIDGE_MESSAGE_SOURCE = "abyss-cartridge-bridge";

  window.addEventListener("message", function (e) {
    if (e.source !== window) return;
    var data = e.data;
    if (!data || data.source !== BRIDGE_MESSAGE_SOURCE || data.type !== "toggle-back") return;
    toggleBack();
  });

  /* ---------------------------------------------------------------
   * 診断: 表/裏の状態を並べてconsoleへ出す(__abyssCartridge経由の手動実行)
   * --------------------------------------------------------------- */
  function readState(doc, currentScrollY) {
    var hud = doc.querySelector(".ascent-hud");
    return {
      curseLevel: hud && hud.dataset.lv ? hud.dataset.lv : "0",
      curseActive: !!(hud && hud.classList.contains("active")),
      scrollY: currentScrollY,
    };
  }

  function readFrontState() {
    return readState(document, y);
  }

  function readBackState() {
    if (!backReady) {
      return { curseLevel: "N/A", curseActive: "N/A", scrollY: "N/A" };
    }
    var backScrollY;
    try {
      backScrollY = backFrame.contentWindow.scrollY;
    } catch (err) {
      backScrollY = "ERR";
    }
    return readState(backFrame.contentDocument, backScrollY);
  }

  /* back側のscrollYが数値でない(N/A・ERR、裏未ロード等)場合はnullを返し、
     呼び出し側はそのままログ・戻り値でN/Aとして扱う(NaNを出さない)。 */
  function computeDrift(frontScrollY, backScrollY) {
    if (typeof backScrollY !== "number" || typeof frontScrollY !== "number") return null;
    return Math.round((backScrollY - frontScrollY) * 10) / 10;
  }

  function logAscentComparison() {
    var f = readFrontState();
    var b = readBackState();
    var drift = computeDrift(f.scrollY, b.scrollY);
    console.log(
      "[abyss-cartridge] ascent | front(無傷): curseLevel=" + f.curseLevel +
      " curseActive=" + f.curseActive + " scrollY=" + f.scrollY +
      " || back(肩代わり): curseLevel=" + b.curseLevel +
      " curseActive=" + b.curseActive + " scrollY=" + b.scrollY +
      " || drift=" + (drift === null ? "N/A" : drift)
    );
  }

  function scrollDrift() {
    var f = readFrontState();
    var b = readBackState();
    return {
      front: f.scrollY,
      back: b.scrollY,
      drift: computeDrift(f.scrollY, b.scrollY),
    };
  }

  window.__abyssCartridge = {
    readFrontState: readFrontState,
    readBackState: readBackState,
    logAscentComparison: logAscentComparison,
    scrollDrift: scrollDrift,
    toggleBack: toggleBack,
    showBack: showBack,
    hideBack: hideBack,
    backRect: backRect,
  };
})();
