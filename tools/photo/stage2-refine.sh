#!/bin/zsh
# «Перегородки» без чертёжных линий: швы ГКЛ, каркас потолка и маяки — широкая мягкая фактура, листы разного тона
set -e
cd /private/tmp/claude-501/-Users-vlad-Projects-builder-/a3b4cb1c-1df2-4ff5-b348-61ad05c0550e/scratchpad/weave
VPX=2752; VPY=1430
BEACONS=()
for bx in -2400 -800 800 2400 4000 5600 7200; do BEACONS+=(-draw "line $VPX,$VPY $bx,3072"); done
magick -size 5504x3072 xc:black -stroke "rgb(34,33,31)" -strokewidth 16 "${BEACONS[@]}" m_floor.png -compose Multiply -composite -blur 0x16 -alpha off beacons.png
# листы: полосы по стенам с тоном ±3 %
SHEETS=()
xs=(0 120 262 430 578 760 955)
for i in 1 2 3 4 5 6; do a=${xs[$i]}; b=${xs[$((i+1))]}; [ -z "$b" ] && continue; v=$(( 120 + (i * 37 % 7) * 3 )); SHEETS+=(-fill "rgb($v,$v,$v)" -draw "rectangle $a,346 $b,2480"); done
xs2=(4560 4924 5060 5196 5330 5470 5504)
for i in 1 2 3 4 5 6; do a=${xs2[$i]}; b=${xs2[$((i+1))]}; [ -z "$b" ] && continue; v=$(( 120 + (i * 53 % 7) * 3 )); SHEETS+=(-fill "rgb($v,$v,$v)" -draw "rectangle $a,346 $b,2480"); done
magick -size 5504x3072 xc:"rgb(128,128,128)" "${SHEETS[@]}" -blur 0x3 sheets.png
# швы: светлая лента шириной ~20 px, сильно размыта
J=(-fill white)
for x in 120 262 430 578 760 4924 5060 5196 5330 5470; do J+=(-draw "rectangle $x,346 $((x+20)),2480"); done
J+=(-draw "rectangle 0,1266 950,1284" -draw "rectangle 4560,1266 5504,1284")
magick -size 5504x3072 xc:black "${J[@]}" -blur 0x12 -alpha off -colorspace gray joints.png
# каркас потолка: тёмные профили, мягкие
G=(-stroke white -strokewidth 14)
for y in 140 260 380 480; do G+=(-draw "line 600,$y 4920,$y"); done
for x in 900 1500 2100 2700 3300 3900 4500; do G+=(-draw "line $x,60 $x,520"); done
magick -size 5504x3072 xc:black "${G[@]}" -blur 0x9 -alpha off -colorspace gray grid.png
magick stage2-base.png sheets.png m_wall.png -compose Overlay -composite s2a.png
magick s2a.png \( joints.png -fill "rgb(240,236,228)" -colorize 100 \) \( joints.png -evaluate multiply 0.16 \) -compose Over -composite s2b.png
magick s2b.png \( grid.png -fill "rgb(64,68,74)" -colorize 100 \) \( grid.png -evaluate multiply 0.24 \) -compose Over -composite s2c.png
magick s2c.png \( m_floor.png -fill "rgb(120,124,128)" -colorize 100 \) m_floor.png -compose Multiply -composite s2m.png
magick s2c.png s2m.png -compose Blend -define compose:args=35 -composite beacons.png -compose Screen -composite s2d.png
magick s2d.png \( s3.png -modulate 100,70 \) -compose Colorize -composite s2col.png
magick s2d.png s2col.png -compose Blend -define compose:args=45 -composite stage2.png
rm -f s2a.png s2b.png s2c.png s2d.png s2m.png s2col.png beacons.png sheets.png joints.png grid.png
magick stage2.png -resize 900x st2d.jpg
# летний вид за стеклом (маска и вид из summer-window.sh); в сайт экспортируется stage2-summer.png
magick stage2.png view-full.png m_glass-b.png -composite stage2-summer.png
echo ok
