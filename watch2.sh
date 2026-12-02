#!/bin/bash
# 看门狗 v2：pi 死了 / 20 分钟没写文件 / ssh 连续失败 → 退出并通知
fails=0
for i in $(seq 1 600); do
  out=$(timeout 25 ssh -o ConnectTimeout=8 -o BatchMode=yes sb 'bash /home/sbtzk/nnstat.sh' 2>/dev/null | tail -1)
  state=$(echo "$out" | awk '{print $1}')
  mt=$(echo "$out" | awk '{print $2}')
  if [ "$state" = "NO" ]; then
    echo "PI_DEAD $(date '+%F %H:%M:%S')"; exit 1
  fi
  if [ -z "$state" ]; then
    fails=$((fails+1))
    if [ "$fails" -ge 5 ]; then echo "SSH_DOWN x$fails $(date '+%F %H:%M:%S')"; exit 3; fi
    sleep 60; continue
  fi
  fails=0
  now=$(date +%s)
  if [ -n "$mt" ]; then
    gap=$((now - mt))
    if [ "$gap" -gt 1200 ]; then echo "PI_STALL ${gap}s $(date '+%F %H:%M:%S')"; exit 2; fi
  fi
  sleep 120
done
echo "WATCH_TIMEOUT"
