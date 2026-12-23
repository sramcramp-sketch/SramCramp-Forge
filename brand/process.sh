set -euo pipefail
export LD_LIBRARY_PATH="$PWD/brand"
mkdir -p clean
for id in $(seq -w 1 96); do
 name=sc_00${id}.png
 if test -s "clean/$name"; then continue; fi
 until grep -Fq "$name'" film.log; do
  if grep -q 'Blender quit' film.log; then exit 2; fi
  sleep 5
 done
 ffmpeg -threads 1 -v error -i "frames/$name" -pix_fmt rgb24 -f rawvideo - | brand/denoise | ffmpeg -threads 1 -v error -f rawvideo -s 1920x1080 -pix_fmt rgb24 -i - -compression_level 3 -y "clean/$name"
 echo "$name"
done
