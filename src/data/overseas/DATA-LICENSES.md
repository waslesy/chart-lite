# Data licenses and attribution

The MIT software license does not override the licenses of the bundled datasets.

- Natural Earth: Public Domain, https://www.naturalearthdata.com/about/terms-of-use/.
- Japan ADM1: Open Data Commons Open Database License 1.0 (ODbL), https://opendatacommons.org/licenses/odbl/1-0/.
- Japan ADM2: the pinned geoBoundaries metadata declares Creative Commons Attribution-ShareAlike 2.0, https://creativecommons.org/licenses/by-sa/2.0/. It also identifies OpenStreetMap/Wambacher data from 2017 and links to the OpenStreetMap copyright page. That source is ODbL; resolve the discrepancy with the provider before public redistribution of ADM2.

Japan datasets: © OpenStreetMap contributors, https://www.openstreetmap.org/copyright; Wambacher; geoBoundaries, William & Mary geoLab; Runfola et al. (2020), https://doi.org/10.1371/journal.pone.0231866. chart-lite simplifies geometry and selects/renames properties. The compact boundary databases retain applicable source terms; the exact source URLs, license metadata URLs and verified metadata SHA-256 values are recorded in manifest.json.

The historical metadata is from geoBoundaries commit 9469f09, build Dec 12, 2023. Do not infer a country's license from the gbOpen collection name.

## Japan ADM2 provenance discrepancy

The OpenStreetMap Foundation states that extracts after September 2012 are licensed under ODbL 1.0 (https://osmfoundation.org/wiki/Licence). The geoBoundaries project also recorded ODbL 1.0 for its earlier Japan ADM2 release with the same 2017 reference year and OpenStreetMap/Wambacher source (https://github.com/wmgeolab/geoBoundaries/issues/10). These are strong evidence of an upstream metadata error, not a confirmation for the exact 2023 snapshot. Do not treat the dataset as MIT or CC BY 4.0; retain the original metadata and attribution, and obtain upstream clarification before distributing the disputed data or making the historical repository public.
