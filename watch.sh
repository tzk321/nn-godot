#!/bin/bash
# 看门狗：pi 死了 / 20 分钟没写文件 → 退出并通知
SD='$HOME/.pi/agent/sessions/--home-sbtzk-shit-projects-nn-godot--'
for i in $(seq 1 600); do
  alive=$(timeout 25 ssh -o ConnectTimeout=8 -o BatchMode=yes sb 'pgrep -x pi >/dev/null && echo YES || echo NO' 2>/dev/null)
  if ! echo "$alive" | grep -q YES; then
    if echo "$alive" | grep -q NO; then
      echo "PI_DEAD $(date '+%F %H:%M:%S')"
      exit 1
    fi
    echo "SSH_DOWN $(date '+%F %H:%M:%S')"
    sleep 60
    continue
  fi
  mt=$(timeout 25 ssh -o ConnectTimeout=8 -o BatchMode=yes sb 'f=$(ls -t ~/.pi/agent/sessions/--home-sbtzk-shit-projects-nn-godot--/*.jsonl | head -1); stat -c %Y "$f"' 2>/dev/null | tail -1)
  now=$(date +%s)
  if [ -n "$mt" ] && [ "$mt" -gt 0 ] 2>/dev/null; then
    gap=$((now - mt))
    if [ "$gap" -gt 1200 ]; then
      echo "PI_STALL ${gap}s $(date '+%F %H:%M:%S')"
      exit 2
    fi
  fi
  sleep 120
done
echo "WATCH_TIMEOUT"
