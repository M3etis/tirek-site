#!/bin/zsh
# Ранние стадии интерьера из «Чистовой» (s3): материалы меняются по маскам, свет из кадра сохраняется.
# Текстуры: base × (1 − k + 2k·noise), noise около 0,5.
set -e
cd /private/tmp/claude-501/-Users-vlad-Projects-builder-/a3b4cb1c-1df2-4ff5-b348-61ad05c0550e/scratchpad/weave
W=5504; H=3072
mod() { # mod <noise> <k> -> параметры для множителя
  echo "( $1 -evaluate multiply $(( $2 * 2 )) -evaluate add $(( (1 - $2) * 100 ))% )"
}
magick n_big.png n_mid.png n_fine.png -evaluate-sequence mean n_mix.png
light() { magick s3.png -colorspace gray -blur 0x$1 -colorspace sRGB $2; }
# Свет на полу: от окна к камере темнее, к центру светлее, слева тёплый солнечный клин
magick -size 5504x3072 xc: -sparse-color Barycentric '2752,2330 gray(80%) 2752,3072 gray(52%) 0,3072 gray(44%) 5504,3072 gray(47%)' \
  \( -size 5504x3072 xc:black -fill "rgb(70,52,30)" -draw "polygon 600,2330 1500,2330 900,3072 0,3072 0,2700" -blur 0x120 \) -compose Screen -composite light_floor.png
light 3 light_wall.png

mul() { # mul <in> <noise> <k> <out>
  local a=$(( $3 * 2 )); local b=$(( (1 - $3) * 100 ))
  magick $1 \( $2 -evaluate multiply $a -evaluate add ${b}% \) -compose Multiply -composite $4
}

### Стадия 2: штукатурка и гипсокартон, стяжка
magick s3.png -modulate 97,10,100 p0.png
mul p0.png n_mix.png 0.10 p1.png
magick p1.png -fill "rgba(236,233,226,0.16)" \
  -draw "rectangle 262,346 300,2470" -draw "rectangle 578,346 612,2420" -draw "rectangle 5196,346 5234,2480" -draw "rectangle 4924,531 4958,2350" p_wall.png
magick light_floor.png -fill "#8f8b84" -colorize 40% -modulate 92 f0.png
mul f0.png n_mid.png 0.12 f1.png
mul f1.png n_big.png 0.06 f2.png
mul f2.png n_fine.png 0.06 p_floor.png
magick s3.png p_wall.png m_wall.png -compose Over -composite p_floor.png m_floor.png -compose Over -composite stage2.png

### Стадия 1: голый монолит
magick light_wall.png -fill "#86837d" -colorize 22% -modulate 82 c0.png
mul c0.png n_big.png 0.09 c1.png
mul c1.png n_mid.png 0.12 c2.png
mul c2.png n_fine.png 0.06 c3.png
magick c3.png -fill "rgba(40,38,36,0.42)" \
  -draw "rectangle 190,346 197,2480" -draw "rectangle 470,346 477,2440" -draw "rectangle 5060,346 5067,2470" -draw "rectangle 5340,346 5347,2500" \
  -draw "rectangle 590,180 4934,185" -draw "rectangle 590,420 4934,424" \
  -fill "rgba(30,28,26,0.55)" -draw "circle 330,900 339,900" -draw "circle 330,1600 339,1600" -draw "circle 640,900 647,900" -draw "circle 640,1600 647,1600" \
  -draw "circle 5150,900 5159,900" -draw "circle 5150,1650 5159,1650" -draw "circle 5420,900 5429,900" -draw "circle 5420,1650 5429,1650" c_wall.png
magick light_floor.png -fill "#a19c93" -colorize 35% -modulate 98 g0.png
mul g0.png n_big.png 0.08 g1.png
mul g1.png n_mid.png 0.16 g2.png
mul g2.png n_fine.png 0.08 c_floor.png
magick s3.png c_wall.png m_wall.png -compose Over -composite c_floor.png m_floor.png -compose Over -composite stage1.png
magick stage1.png -resize 1400x stage1-prev.jpg
magick stage2.png -resize 1400x stage2-prev.jpg
rm -f p0.png p1.png f0.png f1.png f2.png c0.png c1.png c2.png c3.png g0.png g1.png g2.png
echo done

### Доработка по критике: «Перегородки» узнаваемы, свет как в чистовой
cd /private/tmp/claude-501/-Users-vlad-Projects-builder-/a3b4cb1c-1df2-4ff5-b348-61ad05c0550e/scratchpad/weave
VPX=2752; VPY=1430
# маяки стяжки: светлые рейки от точки схода к нижнему краю
BEACONS=()
for bx in -2400 -800 800 2400 4000 5600 7200; do BEACONS+=(-draw "line $VPX,$VPY $bx,3072"); done
magick -size 5504x3072 xc:black -stroke "rgb(96,92,86)" -strokewidth 7 "${BEACONS[@]}" m_floor.png -compose Multiply -composite -blur 0x2 beacons.png
# листы ГКЛ: вертикальные стыки чаще, горизонтальный стык на 2/3 высоты, ряды саморезов
GKL=(-fill "rgba(238,235,228,0.16)")
for x in 120 262 430 578 760 4924 5060 5196 5330 5470; do GKL+=(-draw "rectangle $x,346 $((x+22)),2480"); done
GKL+=(-draw "rectangle 0,1266 950,1286" -draw "rectangle 4560,1266 5504,1286")
GKL+=(-fill "rgba(70,68,64,0.55)")
for x in 190 345 505 670 4990 5128 5262 5400; do for y in 520 820 1120 1420 1720 2020 2320; do GKL+=(-draw "circle $x,$y $((x+4)),$y"); done; done
# металлический каркас потолка: тёмные профили по соффиту
CEIL=(-stroke "rgba(70,74,80,0.75)" -strokewidth 7)
for y in 120 230 340 450; do CEIL+=(-draw "line 600,$y 4920,$y"); done
for x in 900 1500 2100 2700 3300 3900 4500; do CEIL+=(-draw "line $x,40 $x,520"); done
magick stage2.png "${GKL[@]}" "${CEIL[@]}" stage2b.png
# стяжка темнее и холоднее бетона черновой
magick stage2b.png \( m_floor.png -fill "rgb(120,124,128)" -colorize 100 \) m_floor.png -compose Multiply -composite stage2m.png
magick stage2b.png stage2m.png -compose Blend -define compose:args=35 -composite beacons.png -compose Screen -composite stage2c.png
rm -f stage2m.png
# тёплый тон солнца из чистовой: оттенок и насыщенность от s3, яркость своя
for f in stage1 stage2c; do
  magick $f.png \( s3.png -modulate 100,70 \) -compose Colorize -composite $f-col.png
  magick $f.png $f-col.png -compose Blend -define compose:args=45 -composite $f-warm.png
done
mv stage1-warm.png stage1.png
mv stage2c-warm.png stage2.png
rm -f stage2b.png stage2c.png stage1-col.png stage2c-col.png beacons.png
magick stage1.png -resize 1400x stage1-prev.jpg
magick stage2.png -resize 1400x stage2-prev.jpg
echo refined
