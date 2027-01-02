<div align="center">

<img width="1344" height="756" alt="3d-pr4y-banner" src="https://github.com/user-attachments/assets/efe952e1-86b1-4a59-955f-d45430972586" />
<img width="2688" height="1512" alt="Gemini_Generated_Image_69ef9031ca8e950c" src="https://github.com/user-attachments/assets/084e96e9-a0f6-4eaa-a3c9-f853e79a7fd9" />

# 3D-PR4Y — Architectural BIM Studio (Offline Core)
### *100% Free Offline-First 3D BIM · BoQ/RAB Estimation · DED A3 · X-Ray & Cek Layak · AI Architect (BYOK) · Before/After Image AI · Standalone Prop Studio*

**v38.1.0** · React 18 + Three.js r169 · Vite 6 · 100% Offline PBR · Standalone Prop Studio · Cross-Browser Optimized

[![Version](https://img.shields.io/badge/version-38.1.0-brightgreen?style=flat-square)](#)
[![React](https://img.shields.io/badge/React-18.3-61dafb?style=flat-square&logo=react)](#)
[![Three.js](https://img.shields.io/badge/Three.js-r169-black?style=flat-square&logo=threedotjs)](#)
[![Vite](https://img.shields.io/badge/Vite-6.0-646cff?style=flat-square&logo=vite)](#)
[![Tests](https://img.shields.io/badge/tests-81%2F81_passing-22c55e?style=flat-square)](#-automated-tests)
[![PBR](https://img.shields.io/badge/PBR_Textures-100%25_Offline-0ea5e9?style=flat-square)](#)
[![Offline](https://img.shields.io/badge/Mode-100%25_Local_%2F_Offline-10b981?style=flat-square)](#)
[![Enterprise](https://img.shields.io/badge/Enterprise_Plugin-Sold_Separately-7c3aed?style=flat-square)](#-edition-comparison-free--offline-vs-enterprise-plugin)
[![API Keys](https://img.shields.io/badge/secrets-none_included-f59e0b?style=flat-square)](#-important-notes)

> **GitHub-Ready & 100% Offline Core:** This repository contains the complete **local / offline 3D-PR4Y BIM Studio** + standalone **`PR4Y Prop Studio` (`public/studio/`)**. It is **100% free of API keys, private keys, `.env*` files, `license.json`, backend servers, and the paid `public/enterprise/` plugin** (sold separately).

</div>

---

## ⚡ Quick Start — Install Prerequisites First (Node.js + Git + Project)

> **Before running this project**, make sure **Node.js** and **Git** are installed on your computer. Follow these 3 simple steps in order:

### Step 1 — Install Node.js (LTS, v20 or v22 Recommended)
- **Download:** https://nodejs.org/en/download *(choose **LTS** — requires **Node.js >= 18.18.0** and **npm >= 10.0.0**)*
- **Windows:** Download the `.msi` installer → run it → keep **Add to PATH** checked → click **Next** until **Finish**.
- **macOS:** Download the `.pkg` installer *(or run `brew install node@22` if using Homebrew)*.
- **Linux (Ubuntu/Debian):** Use nvm (`curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash`) then `nvm install --lts`.
- **Restart your terminal**, then verify:
  ```bash
  node -v
  npm -v
  ```
  *(Should print e.g. `v22.x.x` and `10.x.x` or higher.)*

### Step 2 — Install Git
- **Download:** https://git-scm.com/downloads
- **Windows:** Download **Git for Windows** → run the installer with default settings (includes **Git Bash**).
- **macOS:** Run `xcode-select --install` *(or `brew install git`)*.
- **Linux (Ubuntu/Debian):** Run `sudo apt update && sudo apt install -y git`.
- **Restart your terminal**, then verify:
  ```bash
  git --version
  ```

### Step 3 — Clone, Install & Run 3D-PR4Y
```bash
git clone https://github.com/Roryrockinland/3D-PR4Y.git
cd 3D-PR4Y
npm install
npm run dev
```
Then open **`http://localhost:5173/`** in your browser!

> **Windows PowerShell tip:** If `npm` is blocked by execution policy, use **`npm.cmd install`** and **`npm.cmd run dev`**.  
> **No Git?** You can also download the ZIP from the GitHub **Code → Download ZIP** button, extract it, open a terminal inside the extracted folder, and run `npm install` then `npm run dev`.

---

## ✨ What's Included in This Offline Repository (v38.1.0)

| Module | Key Offline Features |
|---|---|
| **🧩 Standalone `PR4Y Prop Studio` (`public/studio/`)** | Dedicated 3D + 2D orthographic prop editor opened in a new tab (`Prop Studio` button), keeping the main BIM bundle lighter. Includes **`3D \| Split \| 2D`**, 6-plane `Ortho2DPanel`, upgraded **`geometryBuilder.js`** & **`studioStore.js`**, **10 furniture/architectural templates**, **14 PBR presets**, custom textures, **Undo/Redo**, local `localStorage` library, `.pr4yprop.json`/`.GLB`/`.OBJ` export, and real-time **`BroadcastChannel('pr4y-prop-sync')`** sync into Core. |
| **🏷️ Unified Floor Labels (`floorLabels[]`) & Locked-Top Walls** | A single floor slab supports multiple elevation/slope sub-zones via the right-panel **`Label Lantai`** dropdown (`+ Add`, `Delete`, `Offset X/Z`, `W × D`, wall height override). Lowered floors extend walls **downward**; raised floors trim walls from the bottom while keeping wall tops **locked level**. Displays dashed distance lines in 3D and exports automatically to **DED A3 (`ARS-02`)**. |
| **🗺️ 2D Land Shape & Road Blueprint Editor** | Built right above templates in **New Project**. Supports **`Rectangle`**, **`Trapezoid`**, **`L-Shape`**, and **`Custom Free-Draw`** polygons (`0.5 m` snap), road sides (`Front`, `Back`, `Left`, `Right`, `Hook`, `None`), road width, live **Area (m²)** & **KDB %**. Syncs directly into `FloorPlan2D`, `Viewport3D`, `DED A3 (ARS-01)`, and **AI Architect** bounds. |
| **🔆 Accessible 2D Grid Controls** | Inside `LEGEND WARNA 2D CLASSIC`: quick sizes (`0.25m–5m` + custom), brighter defaults, presets (`Normal`, `Terang`, `Kontras`, `Kuning`), color picker, brightness slider (`15%–100%`), and toggle saved locally in `localStorage`. |
| **👁️ Room & Electricity/MCB Label Toggles** | **`Label Ruang Hijau`** includes an expandable per-room dropdown (`Show All` / `Hide All` + eye icons). A **`Label Listrik / MCB`** (`ON`/`OFF`) button right below it hides or shows floating **`ELECTRICITY • MCB`** 3D badges anytime. |
| **⚡ Smart Auto-MCB, Multi-Gang Switch & PVC Pipe Fittings** | Placing 1 lamp or pipe returns cleanly to `select` (no accidental stacking). The 1st lamp auto-creates **1 Main MCB + 1 Switch**; extra lamps reuse the Main MCB and upgrade switches to **2/3/4-gang** *(or add separate switches)*. Live cable lengths feed straight into **RAB**. PVC pipes support extending (`0.2–20 m`), fittings (`Elbow 90°`, `Tee`, `Cross`, `Reducer`), and 1-click branches. |
| **🏛️ Unified Built-in Building Template Gallery** | Single merged gallery (`TemplateGalleryModal.jsx`) covering **19 built-in templates** (**12 full-furniture Indonesian homes/ruko/kos** + **7 commercial/starter shells**) with category filters (**House, Shophouse/Shop, Kos, Building, Commercial, Other**) and search. Every loaded template is an **isolated deep clone** — edit & save freely locally without altering built-in templates. |
| **🧠 Blueprint-First AI Architect (`BYOK` + Offline Brain)** | Bring your own key (`Gemini`, `Claude`, `OpenAI`, `Custom Proxy`) or use the built-in **Offline Revision Parser & Demo**. `aiBlueprintEngine.js` enforces semantic Blueprints, model-tier prompt calibration, unified **SNI/PBG Quality Gate** (`0–100`), **Design Critic**, **Budget-Aware** check, **1× targeted repair**, and a **fallback template** so you never hit a dead-end error. |
| **🔒 `Lock Anchor`, Mini-Plan 2D Preview & Trace Log** | Lock any element (`PropertiesPanel` Lock button) so AI cannot move or delete it during incremental patches. **`AiMiniPlanPreview.jsx`** renders a live 2D SVG plan + land polygon + **KDB %** + **Explainable AI Trace Log** pills + quick revision chips + **Target Budget (Jt)** before applying to 3D. |
| **📐 Multi-Floor Scanner, PDF 3-Stage Ingestor & `Video → 3D`** | Local scanner supports `.PNG`/`.JPG`/`.WEBP`/`.DXF`/`.SVG` for `L1/L2/L3`, auto-deskew, **`L/U/T` roof detection**, transparent 2D underlay, **2-point scale calibration**, and **Photo-to-BIM Facade Recipes**. `pdfPacketIngestor.js` handles multi-page PDF classification (`SITE_PLAN`, `DENAH`, `TAMPAK`, `POTONGAN`, `MEP`, `SPEK_RKS`, `BOQ_RAB`) & conflict detection. Includes browser-local **`Video → 3D`** keyframe extractor. |
| **🧭 Tropical Orientation & `Dollhouse Cutaway` Mode** | `siteLandEngine.js` includes `NORTH_DIRECTION_OPTIONS` & tropical afternoon-sun orientation advice (service/bath on hot west, bedrooms on cool east, overstek recommendation). Header toolbar includes a 1-click **`Dollhouse`** button (hides roof & ceiling to inspect interiors cleanly). |
| **💾 100% Local IndexedDB Auto-Save + `2D \| 3D` Gallery** | Automatic local saves (`PR4Y_BIM_DB` + `localStorage` backup), recent project cards with **`2D \| 3D`** thumbnails, `.glb`/`.gltf`/`.obj` local loader & editor (`PR4Y_GLB_ASSETS` + **Color Override**). Cloud storage / remote sync stay safely disabled offline. |
| **🖥️ Clean 2-Row Header, Cinema V-Ray & No-WebGL Fallback** | 2-row `RibbonToolbar`, `Shot HD` + `Video` grouped inside `Modify / Multi-Select`, 12-technique **`Cinema V-Ray`** (`Architecture` & `Structure`), cross-browser adaptive `dpr`/shadows, and automatic **`Software3DFallback`** (interactive Canvas 2D 3D preview) when WebGL 2.0 is unavailable. |
| **🆕 v38.1.0 — X-Ray Fix, `Cek Layak`, `Inspeksi` & Wave 2–3 Engines** | Fixed **double roof (Limas + Gable)** in X-Ray (`structuralAnatomy.js` + `rccStructurePreview.js`), added **`Cek Layak`** (feasibility score/grade + 1-click Auto-Repair) & **`Inspeksi`** (X-Ray + frame-only roof + compact labels) toolbar buttons, **2-way camera sync (`fov: 45`)**, **Tab `Gambar` + Before/After Slider** + IndexedDB **`Rekaman`** history, smooth curved arches & **`niche_arch`** (wood shelves + optional LED), **GLB auto-jamb/architrave filler**, **`wallCeramic` +4 mm overlay**, solid **floor plinth to `Y = 0`**, clearer GLB error badge, and **5 unit-tested pure engines** (`lightSteelRoofCalculator`, `floorPlinthEngine`, `wallCeramicEngine`, `wallFilletEngine`, `steelWarehouseEngine`). *(Note: dedicated Properties Panel / Schedule Modal UI forms for the 5 new engines are planned as follow-on wiring.)* |
| **🧪 Automated Tests (`81/81 PASS`)** | Covers BIM invariants, L/U/T roofs, DXF/SVG scanner, floor label wall sync, site land engine, MEP auto-wiring & Auto-Connect, RCC Rebar, multi-country codes, Renovation Guard, Visual Revision Diff, Comfort Score, RFQ, compatibility, unified template catalog isolation, **AI Golden Benchmark**, PDF 3-stage ingestion, ECDSA license gate, **X-Ray roof & anatomy parity**, **Wave 2 & 3 engines**, and telemetry safety. |

---

## 🏆 Edition Comparison: Free / Offline vs Enterprise Plugin

> **Important:** This GitHub repository contains **3D-PR4Y Core (Free / Offline)** with all local BIM, `2D`, `Standard 3D`, `Dollhouse`, `Cinema V-Ray`, `Prop Studio`, `BoQ/RAB`, `DED A3`, `3D Export`, and `BYOK` AI features. The **`PR4Y Enterprise Studio` plugin is sold separately** and is **not included** in this repository.

| Feature / Aspect | **Free / Offline** *(This GitHub Repo)* | **Enterprise Studio Plugin** *(Sold Separately ZIP + `license.json`)* |
|---|---|---|
| **Availability** | **Free Tier (Offline Core — Proprietary / Non-MIT)** | **Sold Separately** (single-company license) |
| **2D/3D BIM Editor, Structure, MEP, Pool, Stairs** | ✅ Full (`1:1`) | ✅ Full (`1:1` real-time single-tab sync) |
| **Standalone `PR4Y Prop Studio` (`public/studio/`)** | ✅ Full Local Mode (`.json`/`.GLB`/`.OBJ`) | ✅ Full Local Mode |
| **19 Built-in Building Templates (Deep Clone)** | ✅ Included | ✅ Included |
| **`Standard 3D`, `Dollhouse` & `Cinema V-Ray`** | ✅ Included (12 render techniques, `Shot HD`) | ✅ Included |
| **`Enterprise Studio` Engine + `X-Ray RAB Sync`** | ❌ Not included | ✅ **Exclusive** (`public/enterprise/` plugin ZIP) |
| **Local Studio HDRI (`.hdr`), Dynamic Sky & Rain** | ❌ *(Procedural PMREM)* | ✅ **Exclusive** |
| **`Studio Pro` Drawer** *(Timelapse, Section Cut, Theme Swapper, Before/After, 8 Bookmarks + Batch HD, 3D Pins)* | ❌ | ✅ **Exclusive** |
| **White-Label Company Logo & Watermark** | ❌ | ✅ **Exclusive** (per company) |
| **AI Architect (`BYOK` own key + Offline Brain)** | ✅ `Gemini`, `Claude`, `GPT`, `Custom Proxy`, `Offline` | ✅ All active providers + `trial_30d` / subscription Offline AI |
| **Video Recording (`.webm` — Local Canvas Capture)** | ✅ **Unlimited** | ✅ **Unlimited** |
| **Online / Cloud Video Render** | ❌ Online Pro / Enterprise only | ✅ **Included** *(Online Pro / Enterprise)* |
| **BoQ / RAB, AHSP, Clash, SNI Audit, DED A3 (9 Sheets)** | ✅ Complete | ✅ Complete (`1:1` synced) |
| **No-WebGL Fallback (`Software3DFallback`)** | ✅ Included | ✅ Included |
| **IndexedDB Auto-Save & `2D \| 3D` Gallery** | ✅ 100% Local | ✅ 100% Local |
| **Offline License Verification (`ECDSA P-256`)** | *(Gate ready, no private key)* | ✅ Active via `license.json` / `ENT1.` |

### 🎨 Visual Differences: `Standard 3D` vs `Cinema V-Ray` vs `Enterprise Studio`

1. **`Standard 3D` (Free — Speed & Drafting):** Lightweight `60 FPS` drafting for floorplans, structure, openings, MEP, and BoQ/RAB, plus 1-click **`Dollhouse`** cutaway.
2. **`Cinema V-Ray` (Free — Fast Presentation & Structure):** 12 rendering techniques inside Core (`Daylight` / `Golden Hour` / `Blue Hour`), procedural normal & roughness maps, `GTAOPass`, `UnrealBloomPass`, tight-fit shadows, `Reflector` pool reflections + caustics, and **`Structure` mode (`Concrete`, `Rebar`, `Load Path`, `Ratio`, `BBS Table`)**.
3. **`Enterprise Studio` (Plugin Sold Separately):** Pre-built `public/enterprise/` addon with local HDRI (`.hdr`), moving clouds, **`Tropical Rain`**, 8-light pool, **Contact Ground AO Skirt**, **`X-Ray + RAB Sync` floating cost badges**, **`Studio Pro` Drawer**, **White-Label Branding**, and hardware auto-detection.

---

## 📌 Table of Contents

| # | Section |
|---|---------|
| 1 | [Quick Start (Node.js + Git + Install)](#-quick-start--install-prerequisites-first-nodejs--git--project) |
| 2 | [What's Included (v38.1.0)](#-whats-included-in-this-offline-repository-v3810) |
| 3 | [Edition Comparison & Visual Differences](#-edition-comparison-free--offline-vs-enterprise-plugin) |
| 4 | [About](#-about) |
| 5 | [Interface Map](#-interface-map) |
| 6 | [Workflow](#-workflow) |
| 7 | [Features](#-features) |
| 8 | [Import & Export Formats](#-import--export-formats) |
| 9 | [Keyboard Shortcuts](#-keyboard-shortcuts) |
| 10 | [Installation](#-installation) |
| 11 | [Running the App](#-running-the-app) |
| 12 | [Automated Tests](#-automated-tests) |
| 13 | [Enterprise Plugin Integration (Sold Separately)](#-enterprise-plugin-integration-sold-separately) |
| 14 | [Tech Stack](#-tech-stack) |
| 15 | [Important Notes & Security](#-important-notes) |
| 16 | [Credits & Contact](#-credits--contact) |

---

## 🏛 About

**3D-PR4Y** is a *local / offline-first Architectural BIM Studio* running completely in the browser for architectural modeling, BoQ/RAB cost estimation, and DED A3 construction documentation — no backend server or database required.

Built for:
- **Architects and drafters** who want to draw floorplans, elevations, and sections with live 3D control
- **Estimators and contractors** who need automated BoQ/RAB quantities straight from the building model
- **Developers and property owners** who want to visualize projects offline before construction
- **Architecture and civil engineering students** learning BIM without heavy licensing costs

---

## 🗺 Interface Map

![Interface Map](./docs/github-interface-map.svg)

| Area | Location | Purpose |
|------|----------|---------|
| **01 Ribbon Toolbar (Clean 2-Row)** | Top (header) | **Row 1:** `3D-PR4Y` Brand, `New`, `Save`, `Load`, `Undo/Redo`, `History`, `AI Architect`, `Scan Floorplan`, `Mode ▾` (`Standard 3D` / `V-Ray` / `Enterprise`), `EN \| ID`, `Pro Menu`, `About`. **Row 2:** `3D \| 2D \| Split \| Dollhouse`, **`Prop Studio`** *(opens local `/studio/` tab)*, `Level + Floor`, `Duplicate/Rotate/Mirror`, `Property`, `Material`, `X-Ray`, `Annotate`, `Clash`, `BOQ/RAB`, `Render Real-Life`, `DED A3`, `Export 3D ▾`. |
| **02 Properties Panel** | Left | Element inspector (dimensions, position, material, **Lock Anchor** button, **`Label Lantai`** dropdown, switch gang selector, PVC pipe length/fittings, live cable RAB, GLB **Color Override**) with bilingual `ID ↔ EN`. |
| **03 Modeling Canvas** | Center | 3D Viewport (+ **`Software3DFallback`**), `2D Floor Plan` (with accessible grid controls), `Split 3D+2D`, and `Modify / Multi-Select` panel featuring **`Shot HD` + `Video`**. |
| **04 Tool Dock** | Bottom | Select, Pan, Move, Join, Measure, Wall, Glass, Shape, Door, Window, Floor, Stair, Ceiling, Roof, Room, Pool, Column, Beam, Foundation, Pipe, Duct, Family. |
| **05 Project Browser** | Right | **`Segments`** tab (**`Label Ruang Hijau`** dropdown + **`Label Listrik / MCB`** toggle + batch paint/plaster), **`Clash`**, and **`Budget / Funds`**. |

---

## 🔄 Workflow

![Workflow Diagram](./docs/github-workflow.svg)

```
Create a New Project (2D Land Shape & Road Blueprint — or Resume Local 2D | 3D Gallery)
      │
      ▼
Build the BIM Model (Manual / 19 Built-in Templates / Floorplan Scan / AI Architect / Prop Studio)
  ├─ Walls, floors (with floorLabels[] & locked-top wall sync), roofs (Hip/Gable/L/U/T)
  ├─ Doors, windows, stairs, columns, beams, foundations, swimming pool
  ├─ Smart MEP: auto MCB + multi-gang switches + live cable RAB + extendable PVC pipes
  └─ Custom Props & .GLB/.OBJ via standalone PR4Y Prop Studio (/studio/)
      │
      ▼
Review, Lock & Validate (100% Local)
  ├─ Unified SNI Quality Gate (0–100), Design Critic, Budget-Aware & Trace Log
  ├─ Lock Anchor elements (read-only for AI incremental patches)
  ├─ Clash Detection + X-Ray Anatomy + Dollhouse Cutaway + Hidden Line (Tech)
  └─ Room & Electricity/MCB label visibility toggles
      │
      ▼
BoQ/RAB, Visualization, Documentation & Export
  ├─ Excel / CSV / PDF BoQ & AHSP • DED A3 Studio (9 sheets incl. Site & Floor Labels)
  ├─ Shot HD (.png) & Video Preview (.webm)
  └─ .3dpr4y.json (local + IndexedDB) / GLB / OBJ / PY / DAE / RB / IFC4 / DXF / HTML5
```

---

## 🎛 Features

### 🧱 Architectural Modeling & Site Controls
- **Land Blueprint & Road Editor (`siteLandEngine.js`):** `rect`, `trapezoid`, `l_shape`, `custom` polygon, road placement, tropical sun orientation (`northAngle`), live `Area (m²)` & `KDB %`.
- **Unified Floor Labels (`floorLabelEngine.js`):** multi-label elevation/slope zones inside one floor slab with automatic **locked-top wall height syncing** and A3 sheet output.
- **Walls, Openings & Roofs:** straight/miter/curved walls, Curtain Walls, 7 door + 7 window styles (anti-overlap), Hip/Gable/Shed/Cross-Gable/`l_hip`/`l_gable`/`u_hip`/`t_hip`, 10 corrugated roofs + 6 3D tile styles, and **Align Roof**.
- **Structure, Stairs & Pools:** columns/beams/pad footings (`D10–D19`, SNI 2847:2019 reference), 6 multi-floor stair designs + automatic void cutting, excavated swimming pools (4 materials + ladder + LED).
- **Smart MEP & Custom Props:** auto **Main MCB**, multi-gang switches (`1–4` buttons), live cable lengths & RAB, extendable PVC pipes with `Elbow`/`Tee`/`Cross`/`Reducer` fittings, 12 trim moldings, and standalone **`PR4Y Prop Studio` (`public/studio/`)**.

### 🤖 Blueprint-First AI Architect (`BYOK`) & Offline Tools
- **Compact Semantic Blueprints (`aiBlueprintEngine.js`):** calibrated prompts per model tier, unified **SNI/PBG Quality Gate**, **Design Critic**, **Budget-Aware** target check, **1× targeted repair**, **fallback Indonesian templates**, **`Lock Anchor`**, and **`AiMiniPlanPreview`** (2D SVG + KDB % + Trace Log + quick revision chips).
- **Multi-Format Local Ingestion (`pdfPacketIngestor.js` & `floorplanVisionEngine.js`):** scan `.PNG`/`.JPG`/`.WEBP`/`.DXF`/`.SVG`/`.PDF`, classify multi-page PDFs (`SITE_PLAN`, `DENAH`, `TAMPAK`, `POTONGAN`, `MEP`, `SPEK_RKS`, `BOQ_RAB`), detect conflicts, calibrate with **2-point scale**, and extract **Photo-to-BIM Facade Recipes**.
- **Built-in Offline Demo & Revision Parser:** test AI layouts & quick prompt revisions without spending API credits.

### 🎨 Materials, Visualization & Local Persistence
- **14 procedural 100% offline PBR textures** (seamless toroidal wrap — zero tiling seams).
- **Consistent `Hidden Line (Tech)`**, **`Dollhouse Cutaway`**, **`Standard 3D`**, and **`Cinema V-Ray`** (12 render techniques + Structure/BBS view).
- **Editable `.GLB`/`.GLTF`/`.OBJ`** stored locally in IndexedDB (`PR4Y_GLB_ASSETS`) with **Color Override**.
- **IndexedDB Auto-Save (`PR4Y_BIM_DB`)** + `localStorage` backup + `2D | 3D` project thumbnails.

---

## 📦 Import & Export Formats

- **Import:** `.3dpr4y.json` · `.glb`/`.gltf` · `.obj` · `.py` · `.dae` · `.rb` · `.ifc` · `.dxf` · `.html` · `.svg` · `.csv` · `.pdf` *(Floorplan Scan / Packet analysis)*.
- **Export:** `.3dpr4y.json` · `.glb` · `.obj` · `.py` *(Blender)* · `.dae` *(COLLADA)* · `.rb` *(SketchUp)* · `.ifc` *(IFC4)* · `.dxf` *(AutoCAD 2D)* · `.html` *(Standalone 3D)* · **DED A3** *(9 sheets)* · **BoQ/RAB** *(XLSX/CSV/PDF)* · **Shot HD** *(PNG)* · **Video Preview** *(WebM)*.

---

## ⌨ Keyboard Shortcuts

| Shortcut | Action | Shortcut | Action |
|----------|--------|----------|--------|
| `Ctrl+Z` / `Ctrl+Shift+Z` | Undo / Redo | `WA` / `GW` / `WS` | Wall / Glass Wall / Shape |
| `Ctrl+S` | Save `.3dpr4y.json` | `DR` / `WN` | Door / Window |
| `Ctrl+A` | Select All (active floor) | `FL` / `CE` / `RF` | Floor / Ceiling / Roof |
| `Delete` / `Backspace` | Delete selected | `ST` / `PL` / `RM` | Stair / Pool / Room |
| `Escape` | Cancel / clear selection | `CL` / `BM` / `FD` | Column / Beam / Foundation |
| `H` / `PN` / `F8` | Pan / Select / Ortho | `PI` / `DT` / `CM` | Pipe / Duct / Family |
| `MD` / `DI` / `MV` / `TR` | Select / Measure / Move / Join | `CO` / `RO` / `DE` | Duplicate / Rotate 90° / Delete |

---

## 🚀 Installation

> First-time setup? See **[Quick Start (Node.js + Git + Project)](#-quick-start--install-prerequisites-first-nodejs--git--project)** at the top for full download links and OS-specific install steps.

```bash
git clone https://github.com/Roryrockinland/3D-PR4Y.git
cd 3D-PR4Y
npm install
```

> Requires **Node.js >= 18.18.0** and **npm >= 10.0.0**. `.npmrc` includes `legacy-peer-deps=true` for clean Three.js + React Three Fiber installation.

---

## ▶ Running the App

```bash
npm run dev        # Development server (http://localhost:5173/)
npm run dev:fresh  # Dev after clearing Vite cache & dist
npm run build      # Production build (dist/)
npm run preview    # Preview production build locally
npm test           # Run all 81 automated tests
npm run clean      # Remove cache & dist
```

> **Windows PowerShell:** if `npm.ps1` is restricted, use `npm.cmd`.

---

## 🧪 Automated Tests

Run `npm test` (Node.js native test runner — **81/81 passing**):
- **`bim-invariants.test.mjs`** — JSON repair, AI patch, architectural rules, L/U/T roofs, offline sample.
- **`floorplan-and-offline.test.mjs`** — SVG/DXF parsers, roof detection, multi-floor builder, offline revisions.
- **`persistence-and-rab.test.mjs`** — `sunPath`, lights, Enterprise state, and BoQ/RAB calculations.
- **`license-verifier.test.mjs`** — ECDSA P-256 verification (`license.json` / `ENT1.*`), tamper rejection, 30-day Offline AI guard, offline license lock.
- **`pro-policy.test.mjs`** — daily render quota guard (`1/day` non-Pro, unlimited Pro) & unlocked local providers. *(Note: local `.webm` canvas recording in `V36EnterpriseSuite` is unlimited offline.)*
- **`plan-to-3d-auto-designer.test.mjs`** — Blueprint `3×3` anti-clash, auto-roof, and `syncWallsToFloorLabels()`.
- **`site-land-engine.test.mjs`** — land polygon area, shapes, edges, and hook road strips.
- **`mep-auto-wiring.test.mjs`** — auto Main MCB, multi-gang switches, PVC pipe extend/fittings, AI `VALID_TYPES`.
- **`template-catalog-unified.test.mjs`** — category classification & client deep-clone isolation.
- **`ai-golden-benchmark.test.mjs`** — semantic Blueprint, model calibration, `locked` anchor protection, PDF 3-stage ingestion, tropical orientation, budget fit, fallback template, and all **12 built-in Indonesia house templates**.
- **`visitor-telemetry.test.mjs`** — safe payload builder test (no API keys included).
- **`xray-roof-and-parity.test.mjs`** — X-Ray single-roof enforcement (no Limas+Gable doubling) and `structuralAnatomy.js` parity checks.
- **`wave2-and-wave3.test.mjs`** — unit tests for `lightSteelRoofCalculator`, `floorPlinthEngine`, `wallCeramicEngine`, `wallFilletEngine`, `steelWarehouseEngine`, and curved arch geometry.

---

## 👑 Enterprise Plugin Integration (Sold Separately)

The **PR4Y Enterprise Studio** package is distributed separately (pre-built ZIP + single-company `license.json`) and is **not included** in this public GitHub repository.

1. Extract the Enterprise plugin ZIP into **`public/enterprise/`**.
2. Place **`license.json`** at **`public/enterprise/license.json`**, or upload via **`Mode → Enterprise → Upload license.json`** / paste an **`ENT1.xxx.yyy`** token.
3. Verified **100% offline** via **ECDSA P-256** (public key only in client; private key stays strictly with the license issuer).

---

## 🛠 Tech Stack

| Category | Library | Version |
|----------|---------|---------|
| **UI / Build** | React / Vite | 18.3.1 / 6.0.11 |
| **3D Engine** | Three.js / R3F / Drei | r169 / 8.17.10 / 9.114.3 |
| **State / Export** | Zustand / web-ifc / xlsx | 4.5.5 / 0.0.64 / 0.18.5 |
| **Prop Studio** | Standalone Vite + React (`public/studio/`) | Three.js r169 |
| **Licensing** | Web Crypto (`ECDSA P-256 + SHA-256`) | Native Browser |
| **Testing** | Node.js Test Runner (`node --test`) | Built-in (`81/81`) |

---

## ⚠ Important Notes

1. **Zero Secrets or API Keys:** This repository contains **no** API keys, `.env*` files, private license keys, or paid `public/enterprise/` plugin files. Enter your own API key in **`AI Architect`** (optional `sessionOnlyKey` in `sessionStorage`).
2. **100% Offline Safe:** All network hooks are optional and fail silently when running locally without any backend server — **zero console errors**.
3. **Performance:** On low-spec PCs/laptops, select the **`Lite`** preset inside **`Pro Menu`** or use **`Standard 3D`**.
4. **No-WebGL Fallback:** Automatically falls back to **`Software3DFallback`** & **`2D Plan`** when WebGL 2.0 is unavailable.
5. **Engineering & SNI Accuracy:** BoQ/RAB, structural BBS, and SNI audit scores are **indicative pre-design estimates** — verify with a licensed professional before construction.
6. **Docs & Roadmap:** See [docs/ROADMAP-AI-CONSISTENCY.md](./docs/ROADMAP-AI-CONSISTENCY.md) and [docs/CHANGELOG-legacy.md](./docs/CHANGELOG-legacy.md).

---

## 🙏 Credits & Contact

<div align="center">

```
  ╔══════════════════════════════════════════════════════╗
  ║                 3D-PR4Y v38.1.0                      ║
  ║        Architectural BIM Studio — Offline Core       ║
  ╠══════════════════════════════════════════════════════╣
  ║  Created by  : Rory Prayana                          ║
  ║  AI Partners : Google Gemini & Claude (Anthropic)    ║
  ╚══════════════════════════════════════════════════════╝
```

| Platform | Link |
|----------|------|
| 📸 Instagram | [@RORYROCKINLAND](https://instagram.com/RORYROCKINLAND) |
| 👤 Facebook | Rory Prayana |
| 📧 Email | roryprayana@yahoo.co.id |

> *"Contact me if you'd like to purchase a PR4Y Enterprise Studio license or request custom features for this software."*

**3D-PR4Y v38.1.0** · Built with ❤️ in Indonesia

</div>
