/* Apply appearance only; diagnostic readings and severity remain owned by Vehicle Health. */
(function(){
 const apply=()=>window.TablohAppearanceRuntime?.diagnostics();
 apply();
 window.addEventListener('pageshow',apply);
 window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change',apply);
})();
