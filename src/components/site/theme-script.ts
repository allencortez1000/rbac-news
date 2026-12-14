/** Where the theme chosen with the header's lightbulb is kept (localStorage). */
export const THEME_KEY = 'rbac:theme'

/**
 * Inline script for <head>: puts the visitor's theme on <html> (data-theme="light" or "dark")
 * before the page shows, so it never flashes the other one. It is the theme chosen with the
 * header's lightbulb, or else the system's (the head's review, R14), also when the browser refuses
 * localStorage. The admin keeps the light theme.
 * Next.js sends its 404 pages as an empty shell that the browser fills in, so this never runs
 * there: the lightbulb (ThemeToggle) puts the theme on <html> for those.
 */
export const THEME_SCRIPT = `(function(){try{if(/^\\/(admin|studio)(\\/|$)/.test(location.pathname))return;var t=null;try{t=localStorage.getItem("${THEME_KEY}")}catch(e){}if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.setAttribute("data-theme",t)}catch(e){}})();`
