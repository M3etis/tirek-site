#!/bin/zsh
# Летний вид за стеклом во всех стадиях интерьера: маска стекла = проём минус переплёты (объединение s3 и s4, запас 4 px)
set -e
G=/private/tmp/claude-501/-Users-vlad-Projects-builder-/a3b4cb1c-1df2-4ff5-b348-61ad05c0550e/scratchpad
cd $G/weave
FR=(-draw "rectangle 951,553 4564,620" -draw "rectangle 951,2265 4564,2321" -draw "rectangle 3536,1672 4229,1705")
for c in "951,974" "1024,1042" "1176,1231" "1273,1291" "1949,2034" "2714,2779" "3462,3557" "4202,4340" "4480,4499" "4546,4564"; do
  a=${c%,*}; b=${c#*,}; FR+=(-draw "rectangle $a,553 $b,2321")
done
magick -size 5504x3072 xc:black -fill white -draw "rectangle 955,616 4560,2269" -fill black "${FR[@]}" -alpha off -colorspace gray m_glass.png
magick m_glass.png -fill black -draw "rectangle 0,0 1065,3072" -draw "rectangle 4340,0 5504,3072" -draw "rectangle 1640,1880 3870,3072" -draw "rectangle 3870,2090 4190,3072" m_glass4.png
for m in m_glass m_glass4; do magick $m.png -blur 0x1.2 $m-b.png; done
# вид: ширина проёма × 1,12, по центру, верх к верху проёма (горизонт ≈ 0,65 высоты стекла, как в исходнике)
magick $G/summer/view-4x.png -resize 4038x -crop 3605x1796+216+0 +repage v.png
magick -size 5504x3072 xc:black v.png -geometry +955+531 -composite view-full.png
for f in stage1 stage2 s3; do magick $f.png view-full.png m_glass-b.png -composite ${f}-summer.png; done
magick s4.png view-full.png m_glass4-b.png -composite s4-summer.png
magick s4-summer.png -resize 1400x s4s-prev.jpg; magick stage1-summer.png -resize 1400x s1s-prev.jpg
rm -f v.png
echo done
