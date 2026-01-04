const memory = {
  recentPages: [],
  userPreferences: {},
  sessionData: {}
};
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch((error) => console.error(error));
chrome.action.onClicked.addListener((tab) => {
  if (tab.id) {
    chrome.sidePanel.open({ tabId: tab.id });
  }
});
chrome.webNavigation.onCompleted.addListener((details) => {
  if (details.frameId === 0) {
    chrome.tabs.get(details.tabId, (tab) => {
      if (tab.url && tab.title) {
        addToMemory({
          url: tab.url,
          title: tab.title,
          timestamp: Date.now()
        });
      }
    });
  }
});
function addToMemory(page) {
  memory.recentPages.unshift(page);
  if (memory.recentPages.length > 100) {
    memory.recentPages.pop();
  }
  chrome.storage.local.set({ browserMemory: memory });
}
chrome.storage.local.get("browserMemory", (result) => {
  if (result.browserMemory) {
    Object.assign(memory, result.browserMemory);
  }
});
chrome.runtime.onMessage.addListener((request, _sender, sendResponse) => {
  if (request.type === "GET_TAB_INFO") {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]) {
        sendResponse({
          url: tabs[0].url,
          title: tabs[0].title,
          id: tabs[0].id
        });
      }
    });
    return true;
  }
  if (request.type === "GET_HISTORY") {
    const query = request.query || "";
    const maxResults = request.maxResults || 100;
    const startTime = request.startTime || Date.now() - 7 * 24 * 60 * 60 * 1e3;
    chrome.history.search({
      text: query,
      maxResults,
      startTime
    }, (results) => {
      sendResponse({ history: results });
    });
    return true;
  }
  if (request.type === "GET_MEMORY") {
    sendResponse({ memory });
    return true;
  }
  async function ensureContentScript(tabId) {
    try {
      await chrome.tabs.sendMessage(tabId, { type: "PING" });
    } catch (error) {
      try {
        await chrome.scripting.executeScript({
          target: { tabId },
          files: ["content.js"]
        });
        await new Promise((resolve) => setTimeout(resolve, 200));
      } catch (injectError) {
        throw injectError;
      }
    }
  }
  if (request.type === "GET_PAGE_CONTEXT") {
    (async () => {
      try {
        const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
        if (tabs[0]?.id) {
          await ensureContentScript(tabs[0].id);
          const response = await chrome.tabs.sendMessage(tabs[0].id, { type: "GET_PAGE_CONTEXT" });
          sendResponse(response);
        } else {
          sendResponse({ success: false, error: "No active tab found" });
        }
      } catch (error) {
        sendResponse({ success: false, error: error.message });
      }
    })();
    return true;
  }
  if (request.type === "EXECUTE_ACTION") {
    (async () => {
      try {
        const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
        if (tabs[0]?.id) {
          await ensureContentScript(tabs[0].id);
          const response = await chrome.tabs.sendMessage(tabs[0].id, {
            type: "EXECUTE_ACTION",
            action: request.action,
            target: request.target,
            selector: request.selector,
            value: request.value,
            key: request.key,
            keys: request.keys,
            coordinates: request.coordinates,
            destination: request.destination,
            direction: request.direction,
            amount: request.amount
          });
          sendResponse(response);
        } else {
          sendResponse({ success: false, error: "No active tab found" });
        }
      } catch (error) {
        sendResponse({ success: false, error: error.message });
      }
    })();
    return true;
  }
  if (request.type === "TAKE_SCREENSHOT") {
    (async () => {
      try {
        const restrictedProtocols = ["chrome://", "chrome-extension://", "edge://", "about:", "devtools://"];
        const isRestricted = (url) => {
          if (!url) return true;
          if (url.startsWith("http://") || url.startsWith("https://")) return false;
          return restrictedProtocols.some((protocol) => url.startsWith(protocol));
        };
        const currentWindow = await chrome.windows.getLastFocused({
          populate: true,
          windowTypes: ["normal"]
        });
        if (!currentWindow || !currentWindow.tabs) {
          console.error("❌ No focused window found");
          sendResponse({ success: false, error: "No browser window found" });
          return;
        }
        let activeTab = currentWindow.tabs.find((tab) => tab.active === true && tab.highlighted === true);
        if (!activeTab) {
          activeTab = currentWindow.tabs.find((tab) => tab.active === true);
        }
        if (!activeTab) {
          console.error("❌ No active tab found in window");
          sendResponse({ success: false, error: "No active tab found" });
          return;
        }
        if (isRestricted(activeTab.url)) {
          if (activeTab.id) {
            await chrome.tabs.update(activeTab.id, { url: "https://www.google.com" });
            await new Promise((resolve) => setTimeout(resolve, 2e3));
            const updatedTab = await chrome.tabs.get(activeTab.id);
            activeTab = updatedTab;
          } else {
            sendResponse({
              success: false,
              error: "Cannot navigate from restricted page"
            });
            return;
          }
        }
        if (currentWindow.id === void 0) {
          throw new Error("Window ID is undefined");
        }
        const dataUrl = await chrome.tabs.captureVisibleTab(currentWindow.id, {
          format: "png",
          quality: 80
        });
        sendResponse({ success: true, screenshot: dataUrl });
      } catch (error) {
        console.error("❌ Screenshot capture error:", error);
        const errorMsg = error instanceof Error ? error.message : String(error);
        console.error("Error details:", errorMsg);
        sendResponse({
          success: false,
          error: `Screenshot failed: ${errorMsg}`
        });
      }
    })().catch((err) => {
      console.error("[SCREENSHOT] Unhandled promise rejection:", err instanceof Error ? err.message : String(err));
    });
    return true;
  }
  if (request.type === "NAVIGATE") {
    (async () => {
      try {
        const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
        if (tabs[0]?.id) {
          await chrome.tabs.update(tabs[0].id, { url: request.url });
          sendResponse({ success: true, url: request.url });
        } else {
          sendResponse({ success: false, error: "No active tab found" });
        }
      } catch (error) {
        sendResponse({ success: false, error: error.message });
      }
    })();
    return true;
  }
  if (request.type === "EXECUTE_SCRIPT") {
    sendResponse({
      success: false,
      error: "EXECUTE_SCRIPT is disabled for security reasons. Use content script messaging instead."
    });
    return true;
  }
  if (request.type === "GET_BOOKMARKS") {
    chrome.bookmarks.getTree((bookmarkTree) => {
      sendResponse({ bookmarks: bookmarkTree });
    });
    return true;
  }
  if (request.type === "STORE_MEMORY") {
    const { key, value } = request;
    memory.sessionData[key] = value;
    chrome.storage.local.set({ browserMemory: memory });
    sendResponse({ success: true });
    return true;
  }
  if (request.type === "PAGE_LOADED") {
    console.log("Page loaded:", request.url);
    return false;
  }
});
console.log("Atlas background service worker loaded");
