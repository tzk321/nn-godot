#!/bin/sh
set -e
cd /root/nn/site
cat > index.html <<'EOF'
<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <title>Nanning Online 0.8.41 · 本地</title>
    <script type="module" crossorigin src="./assets/siteEntry-CNc-9DHk.js"></script>
  </head>
  <body>
    <div id="app"></div>
  </body>
</html>
EOF
F=assets/siteEntry-CNc-9DHk.js
cp "$F" "$F.orig"
# 1) 放行所有 origin
sed -i 's|function O(){if(!h.length)return!0;|function O(){return!0;if(!h.length)return!0;|' "$F"
# 2) 跳过登录闸门
sed -i 's|const r=e()?void 0:await|const r=void 0\&\&await|' "$F"
grep -c 'return!0;if(!h.length)' "$F" || true
grep -c 'void 0&&await' "$F" || true
echo patched
