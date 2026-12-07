#!/usr/bin/env bash
# Builds the client demo (customer app + lab and admin dashboards, all in demo mode) into demo/dist,
# ready to publish as one static site under any sub-path (e.g. a Claude artifact).
# Usage: bash demo/build.sh   (run from the repo root; needs apps/*/node_modules installed)
set -euo pipefail
export EXPO_PUBLIC_INSTAPAY_ADDRESS="${EXPO_PUBLIC_INSTAPAY_ADDRESS:-01092584737}" EXPO_PUBLIC_WALLET_NUMBER="${EXPO_PUBLIC_WALLET_NUMBER:-01092584737}" EXPO_PUBLIC_WHATSAPP_NUMBER="${EXPO_PUBLIC_WHATSAPP_NUMBER:-201038313056}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$ROOT/demo/dist"
[ -e "$ROOT/apps/mobile/.env.production.local" ] && { echo "remove apps/mobile/.env.production.local first (it points the demo at real data)"; exit 1; }
rm -rf "$OUT" && mkdir -p "$OUT"
cp "$ROOT/demo/index.html" "$OUT/index.html"

# Dashboards: relative asset paths. Demo mode = no VITE_SUPABASE_* variables.
for a in lab admin; do
  (cd "$ROOT/apps/$a-web" && env -u VITE_SUPABASE_URL -u VITE_SUPABASE_ANON_KEY npx vite build --base ./ --outDir "$OUT/$a" --emptyOutDir)
done

# Customer app: Expo web export, then make its absolute paths work from a sub-path.
(cd "$ROOT/apps/mobile" && env -u EXPO_PUBLIC_SUPABASE_URL -u EXPO_PUBLIC_SUPABASE_ANON_KEY npx expo export --platform web --output-dir "$OUT/app")
python3 - "$OUT/app" <<'PY'
import glob, re, sys, os
d = sys.argv[1]
for f in glob.glob(os.path.join(d, '_expo/static/js/web/*.js')):
    s = open(f, encoding='utf-8').read()
    t = s.replace('"/_expo/static/', 'window.__B+"_expo/static/').replace('"/assets/', 'window.__B+"assets/')
    if t != s: open(f, 'w', encoding='utf-8').write(t)
p = os.path.join(d, 'index.html'); h = open(p, encoding='utf-8').read()
srcs = re.findall(r'<script src="/(_expo/[^"]+)" defer></script>', h)
h = re.sub(r'<script src="/_expo/[^"]+" defer></script>', '', h)
boot = """<script>
/* Hosted under a sub-path: remember where the files live, load the bundles from there, then start the router at "/". */
window.__B = location.href.replace(/[?#].*$/, '').replace(/[^/]*$/, '');
%s.forEach(function (src) { var s = document.createElement('script'); s.src = window.__B + src; s.async = false; document.head.appendChild(s); });
try { if (location.pathname !== '/') history.replaceState(null, '', '/' + location.hash); } catch (e) {}
</script>""" % ('[' + ','.join('"%s"' % x for x in srcs) + ']')
h = h.replace('<html lang="en">', '<html lang="ar" dir="rtl">').replace('<meta charset="utf-8" />', '<meta charset="utf-8" />\n    ' + boot, 1)
h = h.replace('<link rel="icon" href="/favicon.ico"/>', '')
open(p, 'w', encoding='utf-8').write(h)
PY
rm -f "$OUT/app/metadata.json" "$OUT/app/favicon.ico"
rm -rf "$OUT/app/assets/node_modules/expo-router"
echo "demo built in $OUT"
