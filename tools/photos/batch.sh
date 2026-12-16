#!/bin/bash
# name|src|args
while IFS='|' read -r name src args; do
  [ -z "$name" ] && continue
  n=$(basename $src .jpg)
  python -I compose.py src/$src masks/${n}_mask.png bg4.jpg out/$name.jpg $args &
  while [ $(jobs -r | wc -l) -ge 3 ]; do sleep 1; done
done < shots.txt
wait
