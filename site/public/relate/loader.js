// Loads the RelateDB WebAssembly wrapper as a native ES module (no eval needed)
// and hands it to the app.
import * as relate from "./relate.js";
window.__relate = relate;
window.dispatchEvent(new Event("relate:ready"));
