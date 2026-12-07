export const PRELOADED_KEY = 'rbac:preloaded'

/**
 * Inline script for <head>: marks the page as JS-enabled and, on the first page of a visit,
 * shows the drawing-chevrons preloader (unless the visitor prefers reduced motion).
 */
export const PRELOADER_SCRIPT = `document.documentElement.classList.add("js");(function(){try{if(sessionStorage.getItem("${PRELOADED_KEY}"))return;if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;document.documentElement.classList.add("preloading")}catch(e){}})();`
