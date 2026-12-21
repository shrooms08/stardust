/**
 * Remembers whether this browser had a wallet open, only to choose what to paint first. Whether
 * someone is signed in is decided by the wallet itself.
 */
const KEY = "stardust:has-wallet";

export function rememberSignedIn(signedIn: boolean): void {
  try {
    if (signedIn) localStorage.setItem(KEY, "1");
    else localStorage.removeItem(KEY);
  } catch {
    // Without storage the landing page is painted first.
  }
  if (signedIn) document.documentElement.dataset.wallet = "known";
  else delete document.documentElement.dataset.wallet;
}

/** Runs in the page before the first paint. */
export const OPENING_SCRIPT = `try{if(localStorage.getItem("${KEY}"))document.documentElement.dataset.wallet="known"}catch{}`;
