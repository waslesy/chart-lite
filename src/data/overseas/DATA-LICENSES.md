# Data licenses and attribution

The MIT software license does not override the licenses of the bundled datasets.

- Natural Earth: Public Domain, https://www.naturalearthdata.com/about/terms-of-use/.
- Japan ADM1: Open Data Commons Open Database License 1.0 (ODbL), https://opendatacommons.org/licenses/odbl/1-0/.
- Japan ADM2: [Japan MLIT N03 Administrative Zones, 2026-01-01](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N03-2026.html), [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/) under the [MLIT dataset terms](https://nlftp.mlit.go.jp/ksj/other/agreement_01.html). 国土交通省「国土数値情報（行政区域データ）」を加工して作成。 The [GeoData catalog release 2026-08-04.1](https://geo.maderaojen.me/en/) prepares the nationwide GeoJSON. Chart Lite repairs invalid polygons and retains the five-character `N03_007` codes and Japanese names. [manifest.json](manifest.json) records the upstream and bundled SHA-256 checksums.

Japan ADM1 credit goes to © OpenStreetMap contributors, https://www.openstreetmap.org/copyright; Wambacher; geoBoundaries, William & Mary geoLab; Runfola et al. (2020), https://doi.org/10.1371/journal.pone.0231866. Chart Lite simplifies geometry and selects and renames properties. The compact boundary database retains the ODbL terms. The exact source and verified metadata checksum are recorded in [manifest.json](manifest.json).

The historical metadata is from geoBoundaries commit 9469f09, build Dec 12, 2023. Do not infer a country's license from the gbOpen collection name.

## Japan ADM2 in Git history

Earlier commits contain the former geoBoundaries Japan ADM2 pack and its rendered SVG. The [pinned snapshot metadata](https://media.githubusercontent.com/media/wmgeolab/geoBoundaries/9469f09/releaseData/gbOpen/JPN/ADM2/geoBoundaries-JPN-ADM2-metaData.json) declares CC BY-SA 2.0 and identifies a 2017 OpenStreetMap source. The [OpenStreetMap Foundation license timeline](https://osmfoundation.org/wiki/Licence) places 2017 extracts under ODbL 1.0. Publish a clean source snapshot or resolve the upstream discrepancy before distributing the historical commits.
