# Data licenses and attribution

The MIT software license does not override the licenses of the bundled datasets.

- Natural Earth: Public Domain, https://www.naturalearthdata.com/about/terms-of-use/.
- Japan ADM1 and ADM2: CC BY 4.0, https://creativecommons.org/licenses/by/4.0/. Source: [Japan MLIT N03 administrative areas (2021)](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N03-2021.html); [MLIT government-standard terms](https://nlftp.mlit.go.jp/ksj/other/agreement_01.html) expressly permit reproduction, adaptation and commercial reuse and are compatible with CC BY 4.0. Original survey approval: R2JHf 450.
- Intermediate source: [SmartNews Media Research Institute, 1% simplified 2021 boundaries](https://github.com/smartnews-smri/japan-topography/tree/b403e71eb97f1fdf32f63d16bd485129f703855e/data/municipality/geojson/s0010); its README permits commercial and noncommercial use with the original MLIT credit. chart-lite further reduces geometry and normalizes properties. The exact source revision and blob SHA are recorded in manifest.json.
- Other optional geoBoundaries packs retain their individual source licenses.

Attribution: 「国土数値情報（行政区域データ）」（国土交通省）（https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N03-2021.html）を加工して作成。 Japan MLIT N03 (2021), simplified by SmartNews Media Research Institute and chart-lite. Use for illustrative charts, not surveying or authoritative boundary determination. Some boundaries are provisional.

Japan: 47 prefectures and 1,747 coded municipality features (including designated cities and special wards; four uncoded areas are excluded). ADM2 uses official five-digit municipality codes.

Historical releases contained an ADM2 dataset with conflicting license metadata. It is no longer in the current data tree; do not publicly expose historical copies before resolving their redistribution status.
