#!/bin/sh
# Refit the native Home capture to the photographed glass when either asset changes.
set -eu
cd "$(dirname "$0")/../img"
magick studio-front.webp \
  \( -size 525x1050 xc:none \( native-home.webp -resize 457x \) -geometry +30+23 -composite \
     \( -size 525x1050 xc:black -fill white -draw 'roundrectangle 30,23 486,1015 67,67' \
        -fill black -draw 'roundrectangle 205,37 314,70 17,17' -alpha off \) \
     -geometry +0+0 -compose CopyOpacity -composite \) \
  -compose Over -geometry +0+0 -composite -strip -quality 94 portage-iphone.webp
