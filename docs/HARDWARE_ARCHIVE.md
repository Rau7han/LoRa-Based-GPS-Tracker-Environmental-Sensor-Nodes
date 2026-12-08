# LoRa GPS Tracker

Hardware and enclosure archive for the LoRa tracker built around Seeed XIAO nRF52840 Sense Plus, REYAX RYLR993_Lite, ATGM336H-6N-74 GPS, BME280, DRV2605L and LCM1027A2445F motor. Battery reference: single-cell LiPo SPB-053450, 50 × 34 × 5 mm.

## Start here

- Bench test code and instructions: [`firmware/README.md`](firmware/README.md).

- Editable current enclosure: [`cad/enclosure/current/LoRa_Flat_Enclosure.sc`](cad/enclosure/current/LoRa_Flat_Enclosure.sc).
- Case-only STEP/STL: `cad/enclosure/current/Bottom_Flat_Antenna.step` and `.stl`.
- Assembly reference: `cad/enclosure/current/Assembly_REFERENCE.step`.
- Enclosure preview: [`previews/cad/Enclosure_v5_Flat/Flat_detail.png`](previews/cad/Enclosure_v5_Flat/Flat_detail.png).
- PCB with assigned module models: `cad/models/EasyEDA_3D_Models/Tracking_With_Module_Models.step`.
- Latest collected PCB File Source snapshot: `src/eda/model-binding/PCB_after_binding.txt` (2026-11-22). This is **not a self-contained EasyEDA project**; it depends on project/library definitions.
- Native EasyEDA archives: `src/eda/`. These historical exports predate the 2026-11-22 3D bindings. The most recent routing-stage archive collected is `src/eda/PCB_Routing/LoRa_GPS_Mounting_Holes.epro2`; verify it against the live Tracking project before editing or fabrication.

## Folder structure

| Folder | Contents |
| --- | --- |
| `src/eda/` | Original editable electronics archives and PCB source snapshots |
| `cad/enclosure/current/` | Latest flat-antenna enclosure revision |
| `cad/enclosure/archive/` | Superseded case revisions, including the old lid and rejected tall antenna holder |
| `cad/models/`, `cad/reference/` | Module, connector, antenna and supplied reference models |
| `datasheets/` | Downloaded datasheets, reference material and research notes |
| `docs/` | BOM and pinout tables |
| `reports/` | Historical electrical/mechanical review records |
| `json/` | Structured evidence, configuration and source/hash manifest |
| `scripts/history/` | Historical EasyEDA automation scripts, retained for reference |
| `previews/` | PCB and enclosure images |
| `manufacturing/` | Manufacturing status and limitations |

## Design status and limitations

The current enclosure has a horizontal antenna mount at the USB end, a 10.2 mm USB opening, and **no matching lid**. Main body: 76 × 42 × 16 mm; overall including connector nose: 76 × 63 × 19.5 mm. The old v3 lid is superseded and is not compatible by assumption.

LoRa uses a flat straight-header installation. The assigned XIAO model is an older **Sense visual reference, not an exact Sense Plus model**; the verified Plus PCB footprint was preserved. Battery and GPS antenna are dimensional envelopes; the vibration motor body was not fully represented. Actual cable, antenna connector, screw and printed-part fit still need physical checks.

Historical native DRC and CAD checks are preserved as evidence, not a fresh release approval. GPS RF impedance/stackup and antenna bias, regulator switch-loop geometry and power/current capability retain documented limitations. Read the dated reports before manufacture. Interactive bench firmware is now available in [`firmware/`](firmware/README.md); it is compile-tested, not physically validated.

## Opening and reuse

Install Git LFS, then run `git lfs install` and `git lfs pull` after cloning. CAD models, native archives, PDFs and PNGs use LFS. Open `.sc` in SolidCraft and import `.epro2` in EasyEDA Pro. Scripts may contain old document UUIDs and local absolute paths: review them before execution; do not run them against another design.

Organization preserves original file bytes and leaves both local source folders untouched. `json/source-manifest.json` records source-to-destination mappings and SHA-256 hashes, plus exclusions (backup files, cache/state, and tool request/response transcripts). Source folders: `/home/raushan/Desktop/LoRa tacking` and `/home/raushan/LoRa_GPS_Schematic`.

Third-party datasheets and CAD/reference models remain their respective owners’ material. No blanket license is granted over them.
