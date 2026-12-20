const ANSWER_MS = 1000;

/** The browser's answer to a clipboard request. A refusal or no answer (e.g. a blocked permission prompt) counts as not copied. */
const succeeded = request => Promise.race([
  request.then(() => true, () => false),
  new Promise(resolve => { setTimeout(resolve, ANSWER_MS, false); }),
]);

/** Works without clipboard access (plain http, older phones), but only shortly after a click or key press. */
function copyBySelection(text) {
  const previousFocus = document.activeElement;
  const textArea = document.createElement('textarea');
  textArea.value = text;
  textArea.readOnly = true; // no on-screen keyboard
  textArea.style.cssText = 'position:fixed;top:0;opacity:0;font-size:16px';
  document.body.appendChild(textArea);
  textArea.select();
  textArea.setSelectionRange(0, text.length);
  let copied = false;
  try { copied = document.execCommand('copy'); } catch { /* reported as not copied */ }
  textArea.remove();
  previousFocus?.focus?.();
  return copied;
}

/**
 * Copies text and reports whether it worked. Call it directly from the click or key handler.
 * `source` may be a promise: the copy is then reserved at once, so a slow server reply does not outlive
 * the short time after a click in which browsers allow copying.
 */
export async function copyText(source) {
  let reserved = null;
  if (typeof source !== 'string' && globalThis.ClipboardItem && navigator.clipboard?.write) {
    try {
      const blob = source.then(text => new Blob([text], { type: 'text/plain' }));
      blob.catch(() => {});
      reserved = navigator.clipboard.write([new ClipboardItem({ 'text/plain': blob })]);
      reserved.catch(() => {});
    } catch { reserved = null; /* this browser needs the finished text */ }
  }
  let text;
  try { text = await source; } catch { return false; }
  if (reserved && await succeeded(reserved)) return true;
  if (navigator.clipboard?.writeText && await succeeded(navigator.clipboard.writeText(text))) return true;
  return copyBySelection(text);
}
