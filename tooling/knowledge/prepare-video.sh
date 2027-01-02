#!/usr/bin/env bash
# Makes a screen recording ready for the Knowledge Centre: small, and it plays in every
# browser and on phones.
#
#   tooling/knowledge/prepare-video.sh <recording> <out.mp4>
set -euo pipefail

readonly MAX_BYTES=$((100 * 1024 * 1024))

if [[ $# -ne 2 || ! -f ${1:-} || ${2:-} != *.mp4 ]]; then
  echo "Use: $0 <recording> <out.mp4>" >&2
  exit 2
fi
if [[ -e $2 ]]; then
  echo "$2 is already there. Move it or pick another name." >&2
  exit 2
fi

# A part file first: a stopped run never leaves a broken video under the final name.
part="${2%.mp4}.part.mp4"
trap 'rm -f "$part"' EXIT

# 1080p at most, never made bigger, with even sides as H.264 needs them.
ffmpeg -hide_banner -loglevel error -nostdin -y -i "$1" \
  -map 0:v:0 -map '0:a:0?' \
  -vf "scale='min(1920,iw)':'min(1080,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2,fps=30,format=yuv420p" \
  -c:v libx264 -preset medium -crf 23 \
  -c:a aac -b:a 128k -ac 2 \
  -movflags +faststart "$part"

bytes=$(($(wc -c <"$part")))
if ((bytes > MAX_BYTES)); then
  echo "The video is $((bytes / 1024 / 1024)) MB. The limit is 100 MB. Make it shorter." >&2
  exit 1
fi
mv "$part" "$2"
echo "$2: $((bytes / 1024)) KB"
