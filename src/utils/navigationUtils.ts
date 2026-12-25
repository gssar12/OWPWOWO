/**
 * Safe external navigation helper that avoids window.open popup blocking in sandboxed iframes.
 */
export const openSafeExternalUrl = (url: string): void => {
  if (!url) return;
  try {
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } catch {
    if (typeof window !== 'undefined') {
      window.location.href = url;
    }
  }
};
