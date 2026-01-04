function highlightElement(element, coordinates) {
  const originalOutline = element.style.outline;
  const originalBg = element.style.backgroundColor;
  element.style.outline = "3px solid #007AFF";
  element.style.backgroundColor = "rgba(0, 122, 255, 0.1)";
  const indicator = document.createElement("div");
  indicator.style.cssText = `
    position: fixed;
    left: ${coordinates.x}px;
    top: ${coordinates.y}px;
    width: 20px;
    height: 20px;
    margin-left: -10px;
    margin-top: -10px;
    border-radius: 50%;
    background: rgba(0, 122, 255, 0.5);
    border: 2px solid #007AFF;
    pointer-events: none;
    z-index: 999999;
    animation: atlasClickPulse 0.6s ease-out;
  `;
  if (!document.getElementById("atlas-click-animation")) {
    const style = document.createElement("style");
    style.id = "atlas-click-animation";
    style.textContent = `
      @keyframes atlasClickPulse {
        0% { transform: scale(1); opacity: 1; }
        100% { transform: scale(2.5); opacity: 0; }
      }
    `;
    document.head.appendChild(style);
  }
  document.body.appendChild(indicator);
  setTimeout(() => {
    element.style.outline = originalOutline;
    element.style.backgroundColor = originalBg;
    indicator.remove();
  }, 600);
}
function extractPageContext() {
  const links = Array.from(document.querySelectorAll("a")).slice(0, 50).map((a) => ({
    text: a.textContent?.trim() || "",
    href: a.href
  }));
  const images = Array.from(document.querySelectorAll("img")).slice(0, 20).map((img) => ({
    alt: img.alt,
    src: img.src
  }));
  const forms = Array.from(document.querySelectorAll("form")).map((form) => ({
    id: form.id,
    action: form.action,
    inputs: Array.from(form.querySelectorAll("input, textarea, select")).map((input) => ({
      name: input.name,
      type: input.type || "text"
    }))
  }));
  const getMetaContent = (name) => {
    const meta = document.querySelector(`meta[name="${name}"], meta[property="${name}"]`);
    return meta?.getAttribute("content") || void 0;
  };
  return {
    url: window.location.href,
    title: document.title,
    textContent: document.body.innerText.slice(0, 1e4),
    // Limit to 10k chars
    links,
    images,
    forms,
    metadata: {
      description: getMetaContent("description") || getMetaContent("og:description"),
      keywords: getMetaContent("keywords"),
      author: getMetaContent("author")
    },
    viewport: {
      width: window.innerWidth,
      height: window.innerHeight,
      scrollX: window.scrollX,
      scrollY: window.scrollY,
      devicePixelRatio: window.devicePixelRatio
    }
  };
}
function executePageAction(action, target, value, selector, coordinates, direction, amount, key, keys, destination) {
  try {
    switch (action) {
      case "click":
        if (selector || target) {
          const element = document.querySelector(selector || target);
          if (element) {
            const rect = element.getBoundingClientRect();
            const clickX = rect.left + rect.width / 2;
            const clickY = rect.top + rect.height / 2;
            ["mousedown", "mouseup", "click"].forEach((eventType) => {
              const event = new MouseEvent(eventType, {
                bubbles: true,
                cancelable: true,
                view: window,
                clientX: clickX,
                clientY: clickY
              });
              element.dispatchEvent(event);
            });
            highlightElement(element, coordinates || { x: clickX, y: clickY });
            return { success: true, message: `Clicked element: ${selector || target}`, element: element.tagName };
          }
          return { success: false, message: `Element not found: ${selector || target}` };
        } else if (coordinates) {
          const element = document.elementFromPoint(coordinates.x, coordinates.y);
          if (element) {
            const rect = element.getBoundingClientRect();
            ["mousedown", "mouseup", "click"].forEach((eventType) => {
              const event = new MouseEvent(eventType, {
                bubbles: true,
                cancelable: true,
                view: window,
                clientX: coordinates.x,
                clientY: coordinates.y
              });
              element.dispatchEvent(event);
            });
            highlightElement(element, coordinates);
            return {
              success: true,
              message: `Clicked at (${coordinates.x}, ${coordinates.y})`,
              element: element.tagName,
              text: element.textContent?.slice(0, 50),
              elementBounds: {
                left: rect.left,
                top: rect.top,
                width: rect.width,
                height: rect.height
              }
            };
          }
          console.error("❌ No element found at coordinates");
          return { success: false, message: `No element found at coordinates (${coordinates.x}, ${coordinates.y})` };
        }
        return { success: false, message: "Target selector or coordinates required for click action" };
      case "fill":
        if (value) {
          const textToType = value;
          let element = null;
          if (target && !target.includes(":focus")) {
            element = document.querySelector(target);
          }
          if (!element) {
            element = document.activeElement;
          }
          if (element && (element.tagName === "INPUT" || element.tagName === "TEXTAREA" || element.getAttribute("contenteditable") === "true")) {
            const rect = element.getBoundingClientRect();
            const clickX = rect.left + rect.width / 2;
            const clickY = rect.top + rect.height / 2;
            ["mousedown", "mouseup", "click"].forEach((eventType) => {
              const event = new MouseEvent(eventType, {
                bubbles: true,
                cancelable: true,
                view: window,
                clientX: clickX,
                clientY: clickY
              });
              element.dispatchEvent(event);
            });
            element.focus();
            return new Promise((resolve) => {
              setTimeout(() => {
                const stillFocused = document.activeElement === element;
                if (!stillFocused) {
                  element.focus();
                  setTimeout(() => {
                    proceedWithTyping();
                  }, 100);
                } else {
                  proceedWithTyping();
                }
                function proceedWithTyping() {
                  if (element.tagName === "INPUT" || element.tagName === "TEXTAREA") {
                    const inputElement = element;
                    inputElement.value = "";
                    const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
                      window.HTMLInputElement.prototype,
                      "value"
                    )?.set;
                    if (nativeInputValueSetter) {
                      nativeInputValueSetter.call(inputElement, textToType);
                    } else {
                      inputElement.value = textToType;
                    }
                    inputElement.dispatchEvent(new Event("input", { bubbles: true }));
                    inputElement.dispatchEvent(new Event("change", { bubbles: true }));
                    inputElement.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
                    inputElement.dispatchEvent(new KeyboardEvent("keypress", { key: "Enter", bubbles: true }));
                    inputElement.dispatchEvent(new KeyboardEvent("keyup", { key: "Enter", bubbles: true }));
                  } else if (element.getAttribute("contenteditable") === "true") {
                    element.textContent = textToType;
                    element.dispatchEvent(new Event("input", { bubbles: true }));
                    element.dispatchEvent(new Event("change", { bubbles: true }));
                  }
                  resolve({
                    success: true,
                    message: `Typed "${textToType}" into ${element.tagName}`,
                    element: element.tagName
                  });
                }
              }, 300);
            });
          }
          console.error("❌ Element not typeable:", element?.tagName, element);
          return {
            success: false,
            message: element ? `Element ${element.tagName} is not typeable` : `No focused element found. Try clicking on the input field first.`
          };
        }
        return { success: false, message: "Value required for fill action" };
      case "scroll":
        if (direction === "top" || target === "top") {
          window.scrollTo({ top: 0, behavior: "smooth" });
          return { success: true, message: "Scrolled to top" };
        } else if (direction === "bottom" || target === "bottom") {
          window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
          return { success: true, message: "Scrolled to bottom" };
        } else if (direction === "up") {
          window.scrollBy({ top: -(amount || 300), behavior: "smooth" });
          return { success: true, message: `Scrolled up by ${amount || 300}px` };
        } else if (direction === "down") {
          window.scrollBy({ top: amount || 300, behavior: "smooth" });
          return { success: true, message: `Scrolled down by ${amount || 300}px` };
        } else if (selector || target) {
          const element = document.querySelector(selector || target);
          if (element) {
            element.scrollIntoView({ behavior: "smooth", block: "center" });
            return { success: true, message: `Scrolled to: ${selector || target}` };
          }
          return { success: false, message: `Element not found: ${selector || target}` };
        }
        return { success: true, message: "Scrolled" };
      case "keyboard_type":
        if (value) {
          const textToType = value;
          const focusedEl = document.activeElement;
          if (!focusedEl) {
            return { success: false, message: "No element has focus. Click on an input field first." };
          }
          const isInput = focusedEl.tagName === "INPUT";
          const isTextarea = focusedEl.tagName === "TEXTAREA";
          const isContentEditable = focusedEl.getAttribute("contenteditable") === "true";
          if (!isInput && !isTextarea && !isContentEditable) {
            return { success: false, message: `Element ${focusedEl.tagName} is not typeable. Click on an input field first.` };
          }
          for (let i = 0; i < textToType.length; i++) {
            const char = textToType[i];
            const keyEventInit = {
              key: char,
              code: char === " " ? "Space" : `Key${char.toUpperCase()}`,
              bubbles: true,
              cancelable: true
            };
            focusedEl.dispatchEvent(new KeyboardEvent("keydown", keyEventInit));
            focusedEl.dispatchEvent(new KeyboardEvent("keypress", keyEventInit));
            if (isInput || isTextarea) {
              const inputEl = focusedEl;
              inputEl.value = inputEl.value + char;
              inputEl.dispatchEvent(new Event("input", { bubbles: true }));
              inputEl.dispatchEvent(new Event("change", { bubbles: true }));
            } else if (isContentEditable) {
              focusedEl.textContent = (focusedEl.textContent || "") + char;
              focusedEl.dispatchEvent(new Event("input", { bubbles: true }));
            }
            focusedEl.dispatchEvent(new KeyboardEvent("keyup", keyEventInit));
          }
          return {
            success: true,
            message: `Typed "${textToType}" into ${focusedEl.tagName}`,
            element: focusedEl.tagName
          };
        }
        return { success: false, message: "Value required for keyboard_type action" };
      case "press_key":
        const keyToPress = key || value || target || "Enter";
        const focusedElement = document.activeElement;
        if (focusedElement) {
          const keyEventInit = {
            key: keyToPress,
            code: keyToPress === "Enter" ? "Enter" : keyToPress === "Tab" ? "Tab" : keyToPress === "Escape" ? "Escape" : `Key${keyToPress}`,
            bubbles: true,
            cancelable: true
          };
          focusedElement.dispatchEvent(new KeyboardEvent("keydown", keyEventInit));
          focusedElement.dispatchEvent(new KeyboardEvent("keypress", keyEventInit));
          focusedElement.dispatchEvent(new KeyboardEvent("keyup", keyEventInit));
          return { success: true, message: `Pressed ${keyToPress} key` };
        }
        return { success: false, message: "No focused element to send key to" };
      case "clear_input":
        const activeEl = document.activeElement;
        if (activeEl && (activeEl.tagName === "INPUT" || activeEl.tagName === "TEXTAREA" || activeEl.getAttribute("contenteditable") === "true")) {
          if (activeEl.tagName === "INPUT" || activeEl.tagName === "TEXTAREA") {
            activeEl.select();
            document.execCommand("delete");
            activeEl.value = "";
            activeEl.dispatchEvent(new Event("input", { bubbles: true }));
          } else {
            activeEl.textContent = "";
            activeEl.dispatchEvent(new Event("input", { bubbles: true }));
          }
          return { success: true, message: "Cleared input field" };
        }
        return { success: false, message: "No input field focused to clear" };
      case "key_combination":
        const keysList = keys || ["Enter"];
        const targetEl = document.activeElement || document.body;
        for (let i = 0; i < keysList.length - 1; i++) {
          const k = keysList[i];
          targetEl.dispatchEvent(new KeyboardEvent("keydown", {
            key: k,
            code: k,
            bubbles: true,
            cancelable: true
          }));
        }
        const lastKey = keysList[keysList.length - 1];
        targetEl.dispatchEvent(new KeyboardEvent("keydown", { key: lastKey, code: lastKey, bubbles: true }));
        targetEl.dispatchEvent(new KeyboardEvent("keypress", { key: lastKey, code: lastKey, bubbles: true }));
        targetEl.dispatchEvent(new KeyboardEvent("keyup", { key: lastKey, code: lastKey, bubbles: true }));
        for (let i = keysList.length - 2; i >= 0; i--) {
          const k = keysList[i];
          targetEl.dispatchEvent(new KeyboardEvent("keyup", {
            key: k,
            code: k,
            bubbles: true,
            cancelable: true
          }));
        }
        return { success: true, message: `Pressed key combination: ${keysList.join("+")}` };
      case "hover":
        if (coordinates) {
          const hoverEl = document.elementFromPoint(coordinates.x, coordinates.y);
          if (hoverEl) {
            hoverEl.dispatchEvent(new MouseEvent("mouseover", {
              bubbles: true,
              cancelable: true,
              view: window,
              clientX: coordinates.x,
              clientY: coordinates.y
            }));
            hoverEl.dispatchEvent(new MouseEvent("mouseenter", {
              bubbles: true,
              cancelable: true,
              view: window,
              clientX: coordinates.x,
              clientY: coordinates.y
            }));
            return { success: true, message: `Hovered at (${coordinates.x}, ${coordinates.y})`, element: hoverEl.tagName };
          }
          return { success: false, message: `No element at (${coordinates.x}, ${coordinates.y})` };
        }
        return { success: false, message: "Coordinates required for hover" };
      case "drag_drop":
        if (coordinates && destination) {
          const dragEl = document.elementFromPoint(coordinates.x, coordinates.y);
          const dropEl = document.elementFromPoint(destination.x, destination.y);
          if (dragEl && dropEl) {
            try {
              const dataTransfer = new DataTransfer();
              dataTransfer.effectAllowed = "all";
              dragEl.dispatchEvent(new MouseEvent("mousedown", {
                bubbles: true,
                cancelable: true,
                view: window,
                clientX: coordinates.x,
                clientY: coordinates.y,
                buttons: 1
              }));
              dragEl.dispatchEvent(new DragEvent("dragstart", {
                bubbles: true,
                cancelable: true,
                view: window,
                clientX: coordinates.x,
                clientY: coordinates.y,
                dataTransfer
              }));
              const steps = 10;
              const stepX = (destination.x - coordinates.x) / steps;
              const stepY = (destination.y - coordinates.y) / steps;
              for (let i = 1; i <= steps; i++) {
                const currentX = coordinates.x + stepX * i;
                const currentY = coordinates.y + stepY * i;
                const currentEl = document.elementFromPoint(currentX, currentY);
                if (currentEl) {
                  currentEl.dispatchEvent(new MouseEvent("mousemove", {
                    bubbles: true,
                    cancelable: true,
                    view: window,
                    clientX: currentX,
                    clientY: currentY,
                    buttons: 1
                  }));
                  currentEl.dispatchEvent(new DragEvent("dragover", {
                    bubbles: true,
                    cancelable: true,
                    view: window,
                    clientX: currentX,
                    clientY: currentY,
                    dataTransfer
                  }));
                  if (i === 1 && currentEl !== dragEl) {
                    currentEl.dispatchEvent(new DragEvent("dragenter", {
                      bubbles: true,
                      cancelable: true,
                      view: window,
                      clientX: currentX,
                      clientY: currentY,
                      dataTransfer
                    }));
                  }
                }
              }
              dropEl.dispatchEvent(new DragEvent("drop", {
                bubbles: true,
                cancelable: true,
                view: window,
                clientX: destination.x,
                clientY: destination.y,
                dataTransfer
              }));
              dragEl.dispatchEvent(new DragEvent("dragend", {
                bubbles: true,
                cancelable: true,
                view: window,
                clientX: destination.x,
                clientY: destination.y,
                dataTransfer
              }));
              dropEl.dispatchEvent(new MouseEvent("mouseup", {
                bubbles: true,
                cancelable: true,
                view: window,
                clientX: destination.x,
                clientY: destination.y
              }));
              return { success: true, message: `Dragged from (${coordinates.x}, ${coordinates.y}) to (${destination.x}, ${destination.y})` };
            } catch (error) {
              return { success: false, message: `Drag and drop failed: ${error}` };
            }
          }
          return { success: false, message: "Could not find elements at drag or drop coordinates" };
        }
        return { success: false, message: "Both coordinates and destination required for drag_drop" };
      case "mouse_move":
        if (coordinates) {
          const element = document.elementFromPoint(coordinates.x, coordinates.y);
          if (element) {
            const moveEvent = new MouseEvent("mousemove", {
              bubbles: true,
              cancelable: true,
              clientX: coordinates.x,
              clientY: coordinates.y,
              view: window
            });
            element.dispatchEvent(moveEvent);
            return { success: true, message: `Mouse moved to (${coordinates.x}, ${coordinates.y})` };
          }
          return { success: false, message: `No element at coordinates (${coordinates.x}, ${coordinates.y})` };
        }
        return { success: false, message: "Coordinates required for mouse_move action" };
      case "screenshot":
        return { success: true, message: "Screenshot request sent to background" };
      default:
        return { success: false, message: `Unknown action: ${action}` };
    }
  } catch (error) {
    return { success: false, message: `Error: ${error.message}` };
  }
}
chrome.runtime.onMessage.addListener((request, _sender, sendResponse) => {
  if (request.type === "PING") {
    sendResponse({ success: true });
    return true;
  }
  if (request.type === "GET_PAGE_CONTEXT") {
    const context = extractPageContext();
    sendResponse(context);
    return true;
  }
  if (request.type === "EXECUTE_ACTION") {
    const result = executePageAction(
      request.action,
      request.target,
      request.value,
      request.selector,
      request.coordinates,
      request.direction,
      request.amount,
      request.key,
      request.keys,
      request.destination
    );
    if (result instanceof Promise) {
      result.then(sendResponse);
      return true;
    } else {
      sendResponse(result);
      return true;
    }
  }
  if (request.type === "GET_SELECTED_TEXT") {
    const selectedText = window.getSelection()?.toString() || "";
    sendResponse({ text: selectedText });
    return true;
  }
});
function sendPageLoadMessage() {
  chrome.runtime.sendMessage({
    type: "PAGE_LOADED",
    url: window.location.href,
    title: document.title,
    timestamp: Date.now()
  }).catch((error) => {
    console.debug("Could not send PAGE_LOADED message:", error);
  });
  console.log("Atlas content script loaded on:", window.location.href);
}
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", sendPageLoadMessage, { once: true });
} else {
  sendPageLoadMessage();
}
