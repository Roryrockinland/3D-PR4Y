<div align="center">
  
<img width="1344" height="756" alt="3d-pr4y-banner" src="https://github.com/user-attachments/assets/efe952e1-86b1-4a59-955f-d45430972586" />
<img width="2688" height="1512" alt="Gemini_Generated_Image_69ef9031ca8e950c" src="https://github.com/user-attachments/assets/084e96e9-a0f6-4eaa-a3c9-f853e79a7fd9" />

# 3D-PR4Y — Architectural BIM Studio
### *Web-based 3D BIM · BoQ/RAB Estimation · DED A3 Documentation · AI Render · Cinema V-Ray*

**v38.0.0** · React 18 + Three.js r169 · Vite 6 · 100% Offline PBR · Cross-Browser Optimized · Enterprise Plugin Ready

[![Version](https://img.shields.io/badge/version-38.0.0-brightgreen?style=flat-square)](#)
[![React](https://img.shields.io/badge/React-18.3-61dafb?style=flat-square&logo=react)](#)
[![Three.js](https://img.shields.io/badge/Three.js-r169-black?style=flat-square&logo=threedotjs)](#)
[![Vite](https://img.shields.io/badge/Vite-6.0-646cff?style=flat-square&logo=vite)](#)
[![Tests](https://img.shields.io/badge/tests-21%2F21_passing-22c55e?style=flat-square)](#-automated-tests)
[![PBR](https://img.shields.io/badge/PBR_Textures-100%25_Offline-0ea5e9?style=flat-square)](#)
[![Enterprise](https://img.shields.io/badge/Enterprise_Plugin-Sold_Separately-7c3aed?style=flat-square)](#-edition-comparison-free--offline-vs-pro-mode-vs-enterprise)
[![API Keys](https://img.shields.io/badge/secrets-none_included-f59e0b?style=flat-square)](#-important-notes)

<br/>

<a href="https://roryrockinland.id" target="_blank">
  <img src="https://img.shields.io/badge/🚀_USE_ONLINE_AT-RORYROCKINLAND.ID-7928ca?style=for-the-badge&labelColor=0e0920" alt="Use Online at roryrockinland.id" height="44" />
</a>
&nbsp;&nbsp;
<a href="https://roryrockinland.id/3d" target="_blank">
  <img src="https://img.shields.io/badge/🧊_LAUNCH_3D--PR4Y-WEB_STUDIO-a855f7?style=for-the-badge&labelColor=0e0920" alt="Launch 3D-PR4Y Web Studio" height="44" />
</a>

> **Deploy & GitHub-Ready:** This public repository is **free and 100% free of API keys, private keys, `.env*` files, `license.json`, and the paid `public/enterprise/` plugin**. The **PR4Y Enterprise Studio** plugin is sold separately as a single-license ZIP package.

</div>

---

## ✨ What's New (v38.0.0)

| Module | Key Improvements |
|---|---|
| **🖥️ Clean 2-Row Studio Header** | `RibbonToolbar` has been reorganized into **2 symmetrical rows (`79.2px`)** without removing any features. The `Angle` & `Video` buttons now sit right next to **`Shot HD`** inside the **`Modify / Multi-Select`** panel (`CinemaVrayBar` & `EnterpriseHud`) to keep the header clean and spacious. |
| **⚡ Cross-Browser & Low-Spec Optimization** | Prioritizes `powerPreference: 'high-performance'` (with automatic fallback to `default`/`low-power`), adaptive `dpr` & `shadowMap` (`1024`/`1536`/`2048`), removes `backdrop-blur` over active WebGL canvases, applies lightweight `GTAOPass`/`MSAA` in `Lite`/`Balanced` presets, and removes `toDataURL` stutter every 20 seconds while editing. |
| **🛡️ No-WebGL 3D Fallback (`Zero Crash`)** | When a browser or webview does not expose WebGL 2.0 (`FEATURE_FAILURE_EGL_NO_CONFIG`), the app automatically renders **`Software3DFallback`** (an interactive Canvas 2D 3D preview with drag & zoom!) complete with **`2D Plan`**, **`Retry WebGL`**, and GPU diagnostics. |
| **📐 Multi-Floor 2D Floorplan Scanner (`Offline Engine`)** | Scan `.PNG`/`.JPG`/`.WEBP`/`.PDF` and vector `.DXF`/`.SVG` plans for `L1`/`L2`/`L3`, rotate/deskew (`-90°/0°/+90°` + `-15°..+15°`), detect diagonal walls, **auto-detect `L/U/T` roofs**, edit directly before building (`Delete`, `+ Wall`, `+ Door`, `+ Window`), use a transparent underlay in `2D Plan`, and auto-generate white default walls + glow lights + stair voids. |
| **🤖 AI Architect + `NVIDIA NIM` + Pro Policy** | Supports **`NVIDIA NIM (build.nvidia.com)`**, **`Google Gemini`**, **`Anthropic Claude`**, **`OpenAI GPT`**, **`Custom Proxy`**, and the **Offline Revision Parser**. **Pro Mode** is dedicated to **`NVIDIA NIM`** with **unlimited** video renders; **non-Pro / other APIs** are limited to **`1` `.webm` video render per day**. |
| **🔐 Offline ECDSA P-256 Enterprise Licensing** | Asymmetric digital signature verification (`ECDSA P-256 + SHA-256`, supporting `license.json` or compact `ENT1.<payload>.<sig>` tokens), separate entitlements for **Enterprise Studio** and **Offline AI** (`trial_30d` 1-month offline trial inside the Enterprise ZIP vs `subscription`), plus a *clock-rollback guard*. |
| **💾 IndexedDB Auto-Save + `2D \| 3D` Gallery** | Automatic local saves on edit and before tab close/refresh; recent project cards with **`2D \| 3D`** preview toggles, `.glb`/`.gltf`/`.obj` loader/editor (`PR4Y_GLB_ASSETS` + **Color Override**), and optional **Online Portal sync** (save/delete individual *Angle/Shot* images). |
| **🎬 Cinema V-Ray (`Architecture` & `Structure`)** | 12 integrated rendering techniques (`3-Mood`, `Daylight`/`Golden Hour`/`Blue Hour`, normal/roughness maps, clean GTAO, tight-fit 2K shadows, `Reflector` pool reflections + caustics, `Structural Summary` + `BBS Table`). |
| **🧪 Automated Tests & CI** | **`npm test` (`21/21` passing)**: BIM invariants, L/U/T roofs, DXF/SVG scanner, offline revisions, BoQ/RAB persistence, ECDSA P-256 license crypto verification, daily video quota, and `NVIDIA NIM` Pro Mode policy. |

---

## 🏆 Edition Comparison: Free / Offline vs Pro Mode vs Enterprise

> **Important:** This GitHub repository contains **3D-PR4Y Core (Free / Offline)** with all BIM, `2D`, `Standard 3D`, `Cinema V-Ray`, `BoQ/RAB`, `DED A3`, `3D Export`, and `BYOK` (Bring-Your-Own-Key) API features. The **`PR4Y Enterprise Studio` plugin is sold separately** and is **not included** in this public repository.

| Feature / Aspect | **Free / Offline** *(This GitHub Repo)* | **Pro Mode** *(License + `NVIDIA NIM`)* | **Enterprise Studio Plugin** *(Separate ZIP + `license.json`)* |
|---|---|---|---|
| **Status / Pricing** | **Free & Source-Available** | Requires Active License | **Sold Separately** (single-company license) |
| **2D/3D BIM Editor, Structure, MEP, Pool, Stairs** | ✅ Full (`1:1`) | ✅ Full (`1:1`) | ✅ Full (`1:1` real-time single-tab sync) |
| **`Standard 3D` Graphics Mode (Lightweight / Low-Spec)** | ✅ Included | ✅ Included | ✅ Included |
| **`Cinema V-Ray` Mode (`Architecture` & `Structure`)** | ✅ Included (12 render techniques, `Shot HD`) | ✅ Included | ✅ Included |
| **`Enterprise Studio` Graphics Engine** | ❌ Not included | ✅ Unlocked with `license.json` | ✅ **Full Exclusive** (`public/enterprise/` plugin ZIP) |
| **Local Studio HDRI (`.hdr`) + Sky Dome & Moving Clouds** | ❌ *(Procedural PMREM)* | ✅ If plugin installed | ✅ **Exclusive** (`atelier_day.hdr`, dynamic atmosphere) |
| **Pool of 8 `PointLight`s + Tropical Rain + Water Ripples** | ❌ | ✅ If plugin installed | ✅ **Exclusive** |
| **`Studio Pro` Drawer** *(Day-to-Night Reel, Construction Timelapse, Section Cut, Quick Theme Swapper, Before/After Split, 8 Bookmarks + Batch HD, 3D Client Note Pins, Contact Ground AO Skirt)* | ❌ | ✅ If plugin installed | ✅ **Exclusive** |
| **`Hidden Line (Tech)` Mode** | ✅ Included | ✅ Included | ✅ Included (1-click `Tech`) |
| **White-Label Company Logo & Welcome Message** | ❌ | ✅ From `license.json` | ✅ **Exclusive** (per company + `Shot HD` watermark) |
| **Auto-Updating `3D .GLB` Catalog (GitHub) & `.GLB`/`.OBJ` Editor** | ✅ Local loader & editor | ✅ + Catalog auto-sync | ✅ + `PR4Y_GLB_BINARY` bridge to Enterprise |
| **AI Architect Providers (`BYOK` own API key)** | ✅ `Gemini`, `Claude`, `GPT`, `NVIDIA NIM`, `Custom Proxy` | 🔒 **`NVIDIA NIM` only** (`build.nvidia.com`) | 🔒 **`NVIDIA NIM` only** (`build.nvidia.com`) |
| **Offline AI** *(2D → 3D Floorplan Scan & Offline Revision)* | ⚠️ Requires Enterprise license for full access | ✅ **`trial_30d` (1 month offline)** on ZIP or **continuous** with subscription | ✅ **1 month offline** (`trial_30d`) / **full** with subscription |
| **Video Preview Render (`.webm`)** | ⚠️ **`1` video / day** *(non-Pro / other APIs)* | ✅ **Unlimited** | ✅ **Unlimited** |
| **BoQ / RAB, AHSP, Clash Detection, DED A3 (9 Sheets)** | ✅ Complete | ✅ Complete | ✅ Complete (`1:1` synced) |
| **Import/Export (`JSON`, `GLB`, `OBJ`, `PY`, `DAE`, `RB`, `IFC4`, `DXF`, `HTML5`)** | ✅ Complete | ✅ Complete | ✅ Complete |
| **No-WebGL Fallback (`Software3DFallback`)** | ✅ Included | ✅ Included | ✅ Included |
| **IndexedDB Auto-Save & `2D \| 3D` Gallery** | ✅ Included | ✅ Included | ✅ Included + optional Portal sync |
| **Offline License Verification (`ECDSA P-256`)** | *(Gate ready, no private key)* | ✅ Active via `license.json` / `ENT1.` | ✅ Active via `license.json` / `ENT1.` |

### 🎨 Key Visual Differences: `Standard 3D` vs `Cinema V-Ray` vs `Enterprise Studio`

1. **`Standard 3D` (Free — Built for Speed & Drafting)**
   - Optimized for **laying out floorplans, structure, openings, stairs, and BoQ/RAB** lightly (`60 FPS` on standard or low-spec laptops).
   - No heavy post-processing; adaptive shadows default off on the `Lite` preset; 100% offline PBR textures.
2. **`Cinema V-Ray` (Free — Fast Presentation & Structure)**
   - Adds **12 rendering techniques** inside the Core editor: 3 moods (`Daylight` / `Golden Hour` / `Blue Hour`), procedural normal & roughness maps, `GTAOPass`, `UnrealBloomPass`, tight-fit shadows, `Reflector` pool reflections + caustics, and **`Structure` mode (`Concrete`, `Rebar`, `Load Path`, `Ratio`, `BBS Table`)**.
   - **Browser-friendly:** on `Lite`/`Balanced` presets, `MSAA` is disabled (`samples: 0`) and AO/shadow map resolution scales down automatically for smooth performance on Chrome, Firefox, and Edge.
3. **`Enterprise Studio` (Plugin Sold Separately — Premium Client Presentation)**
   - Runs from the pre-built **`public/enterprise/`** package inside a **single tab** with **instant `1:1` sync (`< 5 ms` selection click without rebuilding geometry!)**.
   - **Key visual advantages over Core:**
     - **Local Studio HDRI (`.hdr`)** + atmospheric Sky Dome with **moving clouds & dynamic sun** (`Dawn` / `Midday` / `Golden` / `Blue` / `Night`) + **`Tropical Rain` mode with water ripples**.
     - **Optimized pool of 8 `PointLight`s** for interior/exterior glow + **Contact Ground AO Skirt** so buildings sit naturally on the ground.
     - **Client Presentation Tools (`Studio Pro` Drawer):** **`Day-to-Night Reel`**, **`Construction Timelapse`**, **`3D Section Cut`**, **`Quick Theme Swapper`**, **`Before/After Split Slider`**, **`8 Camera Bookmarks + Batch HD`**, and **`3D Client Note Pins`**.
     - **White-Label Branding:** company name, logo, welcome message, and professional watermarks on **`Shot HD`** exports — verified 100% offline via **`ECDSA P-256`** without compromising project privacy.
     - **Hardware Auto-Detection:** automatically detects iGPU / `<= 4 GB` RAM / `<= 4` CPU cores to keep frame rates smooth with zero manual tuning.

---

## 📌 Table of Contents

| # | Section |
|---|---------|
| 1 | [What's New (v38.0.0)](#-whats-new-v3800) |
| 2 | [Edition Comparison & Visual Differences](#-edition-comparison-free--offline-vs-pro-mode-vs-enterprise) |
| 3 | [About](#-about) |
| 4 | [Interface Map](#-interface-map) |
| 5 | [Workflow](#-workflow) |
| 6 | [Features](#-features) |
| 7 | [Import & Export Formats](#-import--export-formats) |
| 8 | [Keyboard Shortcuts](#-keyboard-shortcuts) |
| 9 | [Installation](#-installation) |
| 10 | [Running the App](#-running-the-app) |
| 11 | [Automated Tests](#-automated-tests) |
| 12 | [Enterprise Plugin Integration (Sold Separately)](#-enterprise-plugin-integration-sold-separately) |
| 13 | [Tech Stack](#-tech-stack) |
| 14 | [Important Notes & Security](#-important-notes) |
| 15 | [Credits & Contact](#-credits--contact) |

---

## 🏛 About

**3D-PR4Y** is a *web-based Architectural BIM Studio* for architectural modeling, BoQ/RAB cost estimation, and DED A3 construction documentation directly in the browser.

Built for:
- **Architects and drafters** who want to draw floorplans, elevations, and sections with live 3D control
- **Estimators and contractors** who need automated BoQ/RAB quantities straight from the building model
- **Developers and property owners** who want to visualize projects before construction begins
- **Architecture and civil engineering students** learning BIM without heavy software licensing costs

---

## 🗺 Interface Map

![Interface Map](./docs/github-interface-map.svg)

| Area | Location | Purpose |
|------|----------|---------|
| **01 Ribbon Toolbar (Clean 2-Row)** | Top (header) | **Row 1:** `3D-PR4Y` Brand, `New`, `Save`, `Load`, `Undo/Redo`, `History`, `AI Architect`, `Scan Floorplan`, `Mode ▾` (`Standard 3D` / `V-Ray` / `Enterprise`), `EN \| ID`, `Pro Menu`, `About`. **Row 2:** `3D \| 2D \| Split`, `Prop`, `Level + Floor`, `Duplicate/Rotate/Mirror`, `Property`, `Material`, `X-Ray`, `Annotate`, `Clash`, `BOQ/RAB`, `Render Real-Life`, `DED A3`, `Export 3D ▾`. |
| **02 Properties Panel** | Left | Selected element inspector (dimensions, position, material, pricing, **Align Roof**, **door swing direction**, GLB/OBJ **Color Override**) with full bilingual `ID ↔ EN` switching. |
| **03 Modeling Canvas** | Center | 3D Viewport (plus automatic **`Software3DFallback`** when WebGL is unavailable), `2D Floor Plan`, `Split 3D+2D`, and the **`Modify / Multi-Select`** panel featuring **`Shot HD` + `Video`** side by side (in `V-Ray` & `Enterprise` modes). |
| **04 Tool Dock** | Bottom | Select, Pan, Move, Join, Measure, Wall, Glass, Shape, Door, Window, Floor, Stair, Ceiling, Roof, Room, Pool, Column, Beam, Foundation, Pipe, Duct, Family. |
| **05 Project Browser** | Right | **`Segments`** tab (Active Segments & BoQ/RAB; 1-click any category to batch-edit paint/plaster, floor controls, Room Label toggle), **`Clash`**, and **`Budget / Funds`**. |

> **Tip:** Collapse the right panel using the `›` button for a much larger 3D/2D workspace.

---

## 🔄 Workflow

![Workflow Diagram](./docs/github-workflow.svg)

```
Create a New Project (or Resume from the 2D | 3D Auto-Save Gallery)
      │
      ▼
Set building size, budget scheme, and graphics mode (Lite / V-Ray / Enterprise*)
      │
      ▼
Build the BIM Model (Manual / 2D Floorplan Scan / AI Architect)
  ├─ Walls, floors, roofs (Hip/Gable/L/U/T), stairs, columns, beams, foundations
  ├─ Doors & windows (auto-hosted into walls + anti-overlap)
  ├─ Rooms/zones for labeling & area calculations
  └─ MEP: pipes, ducts, electrical, trim molding, corrugated roof + editable .GLB/.OBJ
      │
      ▼
Review & Validate
  ├─ Clash Detection (right tab: Clash) + persistent ignore list
  ├─ Indicative SNI-based design guidelines
  └─ Structural anatomy X-Ray, rebar overlay & Hidden Line (Tech)
      │
      ▼
BoQ/RAB, Visualization & Documentation
  ├─ Calculate costs & work schedule (Excel / CSV / PDF)
  ├─ DED A3 Studio (9 sheets: ARS-01 through MEP-01)
  └─ Shot HD (.png) & Video Preview (.webm) — straight from the Modify panel
      │
      ▼
Export & Handoff
  ├─ Native: .3dpr4y.json (+ IndexedDB auto-save & optional Portal sync)
  ├─ 3D: GLB, OBJ, Blender .py, SketchUp .dae / .rb
  └─ BIM & CAD: IFC4, DXF, SVG, Standalone HTML5 3D
```

*\*Enterprise Mode requires the separate plugin ZIP package & `license.json`.*

---

## 🎛 Features

### 🧱 Architectural Modeling
- **Walls:** straight (multi-point chain drawing), automatic miter joins, angle snap (`30°/45°/60°/90°`/free), curved walls (Single Arc, Serpentine, Battered, Colonnade, Ribbed, Cantilever), and Curtain Wall / glazing (4 aluminum frame systems).
- **Openings:** 7 door styles + 7 window styles (including 6 curved variations & empty openings), `0–100%` swing opening, **`Swing Out` / `Swing In`** options, **anti-overlap** protection, and **`2D / 3D`** previews per card in the **Property** menu.
- **Floors, Ceilings & Roofs:** 14 floor materials + 7 tile patterns, automatic concrete roof slabs, 4 3D ceiling models, multi-type roofs (`Hip`, `Gable`, `Shed`, `Cross-Gable`, **`l_hip`**, **`l_gable`**, **`u_hip`**, **`t_hip`**) with downward-facing soffits & open courtyards, 10 corrugated 3D sheet roofs + 6 3D roof tiles, 3 roof truss systems, and **Align Roof**.
- **Structure, Stairs, Pools & MEP:** columns/beams/pad footings (`D10–D19`, SNI 2847:2019 reference), 6 multi-floor stair designs + automatic ceiling/slab void cutting, excavated swimming pools (4 materials + ladder + LED), PVC pipes, HVAC ducts, electrical + automatic NYM cables, and 12 auto-mitered trim moldings.

### 🏗 BIM, Visibility & `Segments`
- **`Segments` Tab (replaces `Model`):** click **once** on a category row (e.g. `Walls & Partitions (12)`) to select all visible elements and batch-edit **Cement Plaster**, **16 paint colors + color picker**, or **paint gloss** (non-wall elements are safely skipped).
- **Per-element eye toggle**, **Multi-floor** (Copy Plan / Slab Only / Empty Floor), **Floor Focus**, **Room/Zone** + 3D labels, persistent **Clash Detection** (`ignoredClashKeys`), **X-Ray Anatomy**, **3D Section Cut**, and **Exploded View + Callouts**.

### 💰 BoQ / RAB, Budget & DED A3 (9 Sheets)
- 2 budget schemes (**Budget Limit** vs **Total Work Cost**), *auto-downgrade material*, *budget top-up*, automatic quantity take-off (paint, concrete, pipes, wiring, Watt/Ampere MCB), plus **Excel / CSV / PDF** exports.
- **DED A3 Studio (9 sheets):** `ARS-01` Site Plan, `ARS-02` Floor Plans, `ARS-03` 4-Side Elevations, `ARS-04` Sections, `ARS-05` Roof Plan, `ARS-06` Door/Window Details, `ARS-07` Specs & Quantity Table, `STR-01` Structure, `MEP-01` MEP & BoQ. *(Indicative only — must be reviewed by a licensed professional prior to construction.)*

### 🎨 Materials, `Hidden Line (Tech)` & Rendering
- **14 procedural 100% offline PBR textures** (seamless toroidal wrap for `aci_semen`, `cat_tembok`, `kamprot_tekstur` — zero tiling seams).
- **Consistent `Hidden Line (Tech)`** across all modes (`Standard 3D`, `V-Ray`, `Enterprise`) for crisp white-paper technical line drawings.
- **Editable `.GLB` / `.GLTF` / `.OBJ`:** binary storage in IndexedDB (`PR4Y_GLB_ASSETS`) + **Color Override** inside the Properties panel.
- **AI Real-Life Render & Walkthrough:** automatic viewport capture, photorealistic architectural prompt builder (`ID`/`EN`), First-Person walkthrough (`WASD` + mouse look), and **`.webm`** video recording (`1`/day non-Pro, **unlimited** in Pro Mode).

### 🤖 AI Architect, `2D Floorplan Scan` & Pro Mode Policy
- **Multi-Provider AI:** `NVIDIA NIM (build.nvidia.com)` *(required & exclusive for Pro Mode)*, `Google Gemini`, `Anthropic Claude`, `OpenAI GPT`, `Custom Proxy Server`, and `sessionOnlyKey` option (`sessionStorage`).
- **AI Swarm Build (`AiBuildAnimator3D`)** & automatic validators (`repairJsonString`, `cleanAndDeOverlapAiWalls`, `enforceLogicalMaterialsByType`, `L/U/T` roof guards).
- **Smart Floorplan Scanner (`L1/L2/L3`):** supports `.PNG`/`.JPG`/`.WEBP`/`.PDF`/`.DXF`/`.SVG`, auto-deskew, `L/U/T` roof detection, interactive corrections before 3D build, and transparent underlay in `2D Plan`.
- **Offline AI Policy:** on Enterprise packages, **Offline AI runs for 1 month (`trial_30d`)** from license issue — or **continuously** for active Enterprise subscribers (3D editing & rendering remain active if Offline AI expires).

### 💾 IndexedDB Auto-Save & Optional Portal Sync
- Auto-saves to `PR4Y_BIM_DB` (IndexedDB) + `localStorage` backup with smart debouncing (`3.5s`) and a `60s` interval without freezing the GPU.
- Recent project gallery inside `NewProjectModal` complete with **`2D | 3D`** preview toggles.
- **Optional Online Portal:** when hosted alongside the Portal backend (`GET /api/v1/auth/me` JSON), `Save` and **`Shot HD`** automatically sync to member accounts (with per-image deletion by members or admins). When running **standalone / offline**, all Portal calls fail silently with zero console errors.

---

## 📦 Import & Export Formats

### Import (Universal Loader)
`.3dpr4y.json` · `.glb` / `.gltf` · `.obj` *(editable mesh)* · `.py` *(snapshot)* · `.dae` *(snapshot)* · `.rb` *(snapshot)* · `.ifc` *(lightweight bounding box)* · `.dxf` *(limited)* · `.html` *(snapshot)* · `.svg` *(snapshot / scanner)* · `.csv` *(snapshot)* · `.pdf` *(page 1 for Floorplan Scan)*.

### Export
`.3dpr4y.json` · `.glb` · `.obj` · `.py` *(Blender bpy)* · `.dae` *(SketchUp COLLADA)* · `.rb` *(SketchUp Ruby)* · `.ifc` *(IFC4)* · `.dxf` *(AutoCAD 2D)* · `.html` *(Standalone 3D)* · **DED A3** *(SVG / HTML / print)* · **BoQ/RAB** *(XLSX / CSV / PDF)* · **Shot HD** *(PNG)* · **Video Preview** *(WebM)*.

---

## ⌨ Keyboard Shortcuts

| Shortcut | Action | Shortcut | Action |
|----------|--------|----------|--------|
| `Ctrl+Z` | Undo | `WA` | Wall |
| `Ctrl+Shift+Z` / `Ctrl+Y` | Redo | `DR` / `WN` | Door / Window |
| `Ctrl+S` | Save project `.3dpr4y.json` | `FL` / `CE` / `RF` | Floor / Ceiling / Roof |
| `Ctrl+A` | Select All (active floor) | `ST` / `PL` / `RM` | Stair / Pool / Room |
| `Delete` / `Backspace` | Delete selected elements | `CL` / `BM` / `FD` | Column / Beam / Foundation |
| `Escape` | Cancel tool / clear selection | `WS` / `GW` | Wall Shape / Glass Wall |
| `H` / `PN` | Toggle Pan / Select | `PI` / `DT` / `CM` | Pipe / Duct / Family |
| `F8` / `OR` | Toggle Ortho Lock | `CO` / `RO` / `DE` | Duplicate / Rotate 90° / Delete |
| `MD` / `DI` / `MV` / `TR` | Select / Measure / Move Wall / Join | | |

---

## 🚀 Installation

### Prerequisites
- **Node.js** `>= 18.18.0` and **npm** `>= 10.0.0`
- A modern browser (**Google Chrome**, **Microsoft Edge**, or **Firefox**) with **Graphics / Hardware Acceleration enabled** for full WebGL 2.0 *(without WebGL 2.0, the app falls back to `Software3DFallback` & `2D Plan`)*

### Quick Start
```bash
git clone https://github.com/Roryrockinland/3D-PR4Y.git
cd 3D-PR4Y
npm install
```

> The `.npmrc` file configures `legacy-peer-deps=true` so Three.js + React Three Fiber install cleanly without peer dependency conflicts.

---

## ▶ Running the App

```bash
# Development server (http://localhost:5173/)
npm run dev

# Development after clearing Vite cache & dist
npm run dev:fresh

# Production build (outputs to dist/)
npm run build

# Preview production build locally
npm run preview

# Run all automated unit tests
npm test

# Clean cache & dist folder
npm run clean
```

> **Windows PowerShell users:** if `npm.ps1` is blocked by execution policy, use `npm.cmd install`, `npm.cmd run dev`, `npm.cmd run dev:fresh`, and `npm.cmd test`.

---

## 🧪 Automated Tests

Run `npm test` (Node.js native test runner — **21/21 passing**):
- **`tests/bim-invariants.test.mjs`** — `repairJsonString`, `applyAiPatchToProject`, `enforceArchitecturalLayoutRules`, **`L/U/T`** roof normals/soffits, `validateAndSnapAiProject`, offline `l_hip` sample.
- **`tests/floorplan-and-offline.test.mjs`** — `SVG` & `DXF` parsers, `hip` vs `l_hip` roof detection, multi-floor white default build + stairs + auto lights, and `applyOfflineRevisionPrompt`.
- **`tests/persistence-and-rab.test.mjs`** — persistence for `sunPath`, lights, Enterprise mode, and BoQ/RAB quantity & cost calculations.
- **`tests/license-verifier.test.mjs`** — **ECDSA P-256** signature verification (`license.json` & `ENT1.*` tokens), tampered payload rejection, 30-day Offline AI expiration without disabling Enterprise, and *clock-rollback guard*.
- **`tests/pro-policy.test.mjs`** — non-Pro **`1` video render/day** cap + next-day reset, **unlimited** Pro Mode, and blocking providers other than **`NVIDIA NIM`** in Pro Mode.

> **Note:** 3 sample signature tests inside `license-verifier.test.mjs` are safely *skipped* when run in public CI environments without the owner's private sample files.

---

## 👑 Enterprise Plugin Integration (Sold Separately)

The **PR4Y Enterprise Studio** package is distributed separately (pre-built ZIP + single-company `license.json`) and is **not included** in this public GitHub repository.

**Installation steps for Enterprise buyers:**
1. Extract the Enterprise plugin ZIP into **`public/enterprise/`** (so `public/enterprise/index.html` and `public/enterprise/manifest.json` are present).
2. Place **`license.json`** at **`public/enterprise/license.json`** (auto-detected), or click **`Mode → Enterprise → Upload license.json`** / paste an **`ENT1.xxx.yyy`** token.
3. The app verifies the **ECDSA P-256** digital signature **100% offline** (the client embeds only the *public key*; the *private key* lives exclusively on the owner's Admin Panel server).
4. Once activated: the editor displays company branding/logo, welcome message, the **`PRO`** badge, the `1:1`-synced **Enterprise Studio** engine, **`NVIDIA NIM` Pro Mode**, and **unlimited `.webm` video renders**.

---

## 🛠 Tech Stack

| Category | Library | Version |
|----------|---------|---------|
| **UI Framework** | React | 18.3.1 |
| **Build Tool** | Vite | 6.0.11 |
| **3D Rendering** | Three.js | r169 |
| **React 3D** | @react-three/fiber / @react-three/drei | 8.17.10 / 9.114.3 |
| **State Management** | Zustand | 4.5.5 |
| **BIM / Spreadsheets** | web-ifc / xlsx | 0.0.64 / 0.18.5 |
| **Styling & Icons** | Tailwind CSS / lucide-react | 3.4.15 / 0.454.0 |
| **Licensing Crypto** | Web Crypto API (`ECDSA P-256 + SHA-256`) | Native Browser |
| **Testing** | Node.js Test Runner (`node --test`) | Built-in |

---

## ⚠ Important Notes

1. **Zero Secrets or API Keys:** This repository contains **no** API keys (`Gemini`, `Claude`, `OpenAI`, `NVIDIA NIM`), `.env*` files, private license keys, or the paid `public/enterprise/` plugin. Enter your own API key through the **`AI Architect`** UI (with the `sessionOnlyKey` option to keep it strictly in `sessionStorage`).
2. **`Cinema V-Ray` & `Enterprise` Modes:** Utilize `GTAOPass`, `UnrealBloomPass`, `ContactShadows`, and adaptive shadows. On low-spec laptops/PCs, select the **`Lite`** preset inside **`Pro Menu`** or use **`Standard 3D`**.
3. **Browsers Without WebGL 2.0:** The app will not crash — it automatically falls back to **`Software3DFallback`** (Canvas 2D 3D preview) and **`2D Plan`** mode. For full hardware acceleration, use Chrome, Edge, or Firefox with **Graphics / Hardware Acceleration** enabled.
4. **Engineering & SNI Accuracy:** BoQ/RAB calculations, structural specs, BBS, and SNI validations are **indicative pre-design estimates** — they must be verified by a licensed architect or civil engineer prior to construction.
5. **Legacy Archive:** Documentation from earlier releases (including archived local collaboration server notes) is preserved in [docs/CHANGELOG-legacy.md](./docs/CHANGELOG-legacy.md).

---

## 🙏 Credits & Contact

<div align="center">

```
  ╔══════════════════════════════════════════════════════╗
  ║                 3D-PR4Y v38.0.0                      ║
  ║        Architectural BIM Studio — Web-based          ║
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

**3D-PR4Y v38.0.0** · Built with ❤️ in Indonesia

</div>
