# 3D model credits

The 3D Bacteria Lab (Microbe Mission bonus game) uses these models from **NIH 3D** (https://3d.nih.gov).
Thank you to the makers! The same list is shown in the game under **3D model thanks**.

| File | NIH 3D entry | Made by | License | Changes made for this game |
|---|---|---|---|---|
| `wall-gram-negative.glb` | [Gram Negative Cell Wall — 3DPX-010751](https://3d.nih.gov/entries/3DPX-010751) | A.C. Vinal, Wake Technical Community College | Public Domain | Split into coloured parts; compressed |
| `wall-gram-positive.glb` | [Gram Positive Bacterial Cell Wall Model — 3DPX-010752](https://3d.nih.gov/entries/3DPX-010752) | A.C. Vinal, Wake Technical Community College | Public Domain | Split into coloured parts; compressed |
| `coccus.glb` | [Coccus (S. aureus) Model - Part II — 3DPX-017981](https://3d.nih.gov/entries/3DPX-017981) | Manuela Alvarado | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Flat printing base rounded; resized and centred; compressed |
| `rod.glb` | [Escherichia coli — 3DPX-016304](https://3d.nih.gov/entries/3DPX-016304) | J. Izard, T.K. Gerbaba and S.R.P. Yumul. *Three-dimensional printing of human microbiome constituents to understand spatial relationships and shape parameters in bacteriology.* The American Biology Teacher (2021) 83(3):188-190 | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | Surface rebuilt smooth from the model's centre line and thickness (printed number removed); compressed |
| `vibrio.glb` | [Vibrio cholerae — 3DPX-016308](https://3d.nih.gov/entries/3DPX-016308) | J. Izard, T.K. Gerbaba and S.R.P. Yumul (same paper as above) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | Surface rebuilt smooth from the model's centre line and thickness (printed number removed); compressed |

`rod.glb` and `vibrio.glb` are changed versions of CC BY-SA models, so these two files are shared under **CC BY-SA 4.0** too.

The spirillum and spirochete shapes are drawn in code (`js/activities/microbe/lab3d.js`) and are not NIH models.

To rebuild the files from the NIH originals, see `tools/prepare-nih-models.py`.
