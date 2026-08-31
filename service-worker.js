"use strict";

/* main-world.js を直接操作できないので、ここはタブへメッセージを中継するだけ。
   message.type は isolated-bridge.js とだけ合わせればよい(ページには渡らない)。 */
chrome.action.onClicked.addListener(function (tab) {
  if (!tab || typeof tab.id !== "number") return;
  chrome.tabs.sendMessage(tab.id, { type: "toggle-back" }, function () {
    if (chrome.runtime.lastError) {
      console.error("[abyss-cartridge] content scriptへのメッセージ送信に失敗した", chrome.runtime.lastError.message);
    }
  });
});
