"use strict";

/* ISOLATED world なので chrome.* は使えるが、MAIN world の main-world.js とは
   window は共有していても JS の実行コンテキストが別なので直接呼べない。
   postMessage はページ内の他スクリプトからも見えるため、main-world.js 側で
   検証できるよう専用のマーカー文字列を付ける。この文字列は main-world.js の
   受信フィルタと一致させること。 */
var BRIDGE_MESSAGE_SOURCE = "abyss-cartridge-bridge";

chrome.runtime.onMessage.addListener(function (message) {
  if (!message || message.type !== "toggle-back") return;
  window.postMessage(
    { source: BRIDGE_MESSAGE_SOURCE, type: "toggle-back" },
    window.location.origin
  );
});
