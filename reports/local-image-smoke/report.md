# Local MCP image smoke report

- Total: **40**
- Succeeded: **40**
- Failed: **0**
- Success rate: **100%**

## China district single-value verification

The Beijing-only value 100 case was generated on Windows by DeepSeek through a real MCP call and the AntV remote chain. The returned image was downloaded and verified as a valid PNG (1600x1000, non-empty).

The compatibility layer converts one distinct finite numeric China district value to a single-color categorical mapping before sending the request, avoiding the upstream continuous-scale `min=max` NaN color failure. DeepSeek did not expose `_meta`; warning visibility is therefore unverified, not evidence that `_meta.warnings` was absent.

## Results

| Status | Tool | Type | Region | Remote | Image | Format | Bytes | Size | Warnings |
|---|---|---|---|---:|---|---|---:|---:|---|
| PASS | visualize_map | district | overseas | no | [image](images/visualize-map-overseas-fra-adm0.svg) | svg | 3083 | 900x560 |  |
| PASS | visualize_map | district | overseas | no | [image](images/visualize-map-overseas-jpn-adm1.svg) | svg | 418880 | 900x560 | 46 ADM1 regions have no supplied value |
| PASS | visualize_map | district | overseas | no | [image](images/visualize-map-overseas-jpn-adm2.svg) | svg | 2944380 | 900x560 | 1717 ADM2 regions have no supplied value |
| PASS | visualize_map | pin | overseas | no | [image](images/visualize-map-overseas-pin.svg) | svg | 409086 | 900x560 |  |
| PASS | visualize_map | path | overseas | no | [image](images/visualize-map-overseas-path.svg) | svg | 409136 | 900x560 |  |
| PASS | visualize_map | path | overseas | no | [image](images/visualize-map-overseas-dateline-path.svg) | svg | 405974 | 900x560 |  |
| PASS | plot_math | explicit | - | no | [image](images/plot-math-explicit-quadratic.svg) | svg | 6448 | 720x720 |  |
| PASS | plot_math | explicit | - | no | [image](images/plot-math-explicit-reciprocal.svg) | svg | 17293 | 720x720 |  |
| PASS | plot_math | explicit | - | no | [image](images/plot-math-explicit-tangent.svg) | svg | 31041 | 720x720 |  |
| PASS | plot_math | parametric | - | no | [image](images/plot-math-parametric-circle.svg) | svg | 5277 | 720x720 |  |
| PASS | plot_math | polar | - | no | [image](images/plot-math-polar-rose.svg) | svg | 9396 | 720x720 |  |
| PASS | plot_math | implicit | - | no | [image](images/plot-math-implicit-circle.svg) | svg | 26539 | 720x720 |  |
| PASS | plot_math | explicit | - | no | [image](images/plot-math-explicit-multiple.svg) | svg | 7969 | 720x720 |  |
| PASS | visualize_data | area | - | yes | [image](images/visualize_data-area.png) | png | 62349 | 1800x1200 | declared MIME image/jpeg, detected image/png |
| PASS | visualize_data | bar | - | yes | [image](images/visualize_data-bar.png) | png | 38979 | 1800x1200 | declared image/jpeg, detected image/png |
| PASS | visualize_data | column | - | yes | [image](images/visualize_data-column.png) | png | 32824 | 1800x1200 | declared image/jpeg, detected image/png |
| PASS | visualize_data | funnel | - | yes | [image](images/visualize_data-funnel.png) | png | 89783 | 1800x1200 | data[0].series is not used by funnel; data[1].series is not used by funnel; data[2].series is not used by funnel; data[3].series is not used by funnel; data[4].series is not used by funnel; data[5].series is not used by funnel; declared MIME image/jpeg, detected image/png |
| PASS | visualize_data | line | - | yes | [image](images/visualize_data-line.png) | png | 85697 | 1800x1200 | declared MIME image/jpeg, detected image/png |
| PASS | visualize_data | pie | - | yes | [image](images/visualize_data-pie.png) | png | 86652 | 1800x1200 | data[0].series is not used by pie; data[1].series is not used by pie; data[2].series is not used by pie; data[3].series is not used by pie; data[4].series is not used by pie; data[5].series is not used by pie; declared MIME image/jpeg, detected image/png |
| PASS | visualize_data | radar | - | yes | [image](images/visualize_data-radar.png) | png | 127483 | 1800x1200 | declared MIME image/jpeg, detected image/png |
| PASS | visualize_data | waterfall | - | yes | [image](images/visualize_data-waterfall.png) | png | 40692 | 1800x1200 | declared MIME image/jpeg, detected image/png |
| PASS | visualize_data | word_cloud | - | yes | [image](images/visualize_data-word_cloud.png) | png | 22022 | 1800x1200 | data[0].series is not used by word_cloud; data[1].series is not used by word_cloud; data[2].series is not used by word_cloud; data[3].series is not used by word_cloud; data[4].series is not used by word_cloud; data[5].series is not used by word_cloud; declared MIME image/jpeg, detected image/png |
| PASS | visualize_data | boxplot | - | yes | [image](images/visualize_data-boxplot.png) | png | 24476 | 1800x1200 | declared MIME image/jpeg, detected image/png |
| PASS | visualize_data | histogram | - | yes | [image](images/visualize_data-histogram.png) | png | 20130 | 1800x1200 | declared image/jpeg, detected image/png |
| PASS | visualize_data | violin | - | yes | [image](images/visualize_data-violin.png) | png | 49827 | 1800x1200 | declared MIME image/jpeg, detected image/png |
| PASS | visualize_data | dual_axes | - | yes | [image](images/visualize_data-dual_axes.png) | png | 71095 | 1800x1200 | declared MIME image/jpeg, detected image/png |
| PASS | visualize_data | liquid | - | yes | [image](images/visualize_data-liquid.png) | png | 81314 | 1800x1200 | declared MIME image/jpeg, detected image/png |
| PASS | visualize_data | scatter | - | yes | [image](images/visualize_data-scatter.png) | png | 26294 | 1800x1200 | declared MIME image/jpeg, detected image/png |
| PASS | visualize_data | treemap | - | yes | [image](images/visualize_data-treemap.png) | png | 12915 | 1800x1200 | declared MIME image/jpeg, detected image/png |
| PASS | visualize_data | spreadsheet | - | yes | [image](images/visualize_data-spreadsheet.png) | png | 9826 | 1200x184 | declared MIME image/jpeg, detected image/png |
| PASS | visualize_structure | flow | - | yes | [image](images/visualize_structure-flow.png) | png | 22590 | 1800x1200 | declared MIME image/jpeg, detected image/png |
| PASS | visualize_structure | network | - | yes | [image](images/visualize_structure-network.png) | png | 53493 | 1800x1200 | declared MIME image/jpeg, detected image/png |
| PASS | visualize_structure | sankey | - | yes | [image](images/visualize_structure-sankey.png) | png | 15617 | 1800x1200 | declared MIME image/jpeg, detected image/png |
| PASS | visualize_structure | fishbone | - | yes | [image](images/visualize_structure-fishbone.png) | png | 32957 | 1800x1200 | declared MIME image/jpeg, detected image/png |
| PASS | visualize_structure | mind_map | - | yes | [image](images/visualize_structure-mind_map.png) | png | 27490 | 1800x1200 | declared MIME image/jpeg, detected image/png |
| PASS | visualize_structure | organization | - | yes | [image](images/visualize_structure-organization.png) | png | 41005 | 1800x1200 | declared MIME image/jpeg, detected image/png |
| PASS | visualize_structure | venn | - | yes | [image](images/visualize_structure-venn.png) | png | 46065 | 1800x1200 | declared image/jpeg, detected image/png |
| PASS | visualize_map | district | china | yes | [image](images/visualize-map-china-district-single-value.png) | png | 161876 | 1600x1000 |  |
| PASS | visualize_map | pin | china | yes | [image](images/visualize-map-china-pin.png) | png | 77508 | 1600x1000 |  |
| PASS | visualize_map | path | china | yes | [image](images/visualize-map-china-path.png) | png | 308361 | 1600x1000 |  |
