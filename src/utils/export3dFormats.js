import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { buildBimThreeScene, extractWorldMeshesFromScene, disposeSceneGroup } from './scene3dBuilder';
import {
  buildPr4ySnapshotObject,
  encodePr4yProjectBase64,
  PR4Y_EMBED_START,
  PR4Y_EMBED_END,
} from './projectEmbedCodec';

function sanitizeSlug(name) {
  return (
    String(name || '3d-pr4y-model')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/^-+|-+$/g, '') || '3d-pr4y-model'
  );
}

function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function escXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * 1. EXPORT BINARY GLB (glTF 2.0) — Siap dibuka di Blender, SketchUp, Unreal Engine, Unity, Windows 3D Viewer
 */
export function exportToGLB(elements, materials, families = [], projectName = '3D-PR4Y', levels = [], fullState = null) {
  return new Promise((resolve, reject) => {
    const sceneGroup = buildBimThreeScene(elements, materials, families, projectName, levels);
    if (fullState) {
      sceneGroup.userData = {
        ...(sceneGroup.userData || {}),
        pr4yProject: buildPr4ySnapshotObject(fullState),
      };
    }
    const exporter = new GLTFExporter();
    const filename = `${sanitizeSlug(projectName)}.glb`;

    exporter.parse(
      sceneGroup,
      (result) => {
        try {
          const blob =
            result instanceof ArrayBuffer
              ? new Blob([result], { type: 'model/gltf-binary' })
              : new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' });
          triggerBlobDownload(blob, filename);
          disposeSceneGroup(sceneGroup);
          resolve({ ok: true, filename });
        } catch (err) {
          disposeSceneGroup(sceneGroup);
          reject(err);
        }
      },
      (error) => {
        disposeSceneGroup(sceneGroup);
        reject(error);
      },
      { binary: true }
    );
  });
}

/**
 * 2. EXPORT PYTHON BLENDER (.py) — Script bpy Lengkap (Z-Up Metric, Collections, Principled BSDF, Camera & Sun)
 */
export function exportToBlenderPython(elements, materials, families = [], projectName = '3D-PR4Y', levels = [], fullState = null) {
  const sceneGroup = buildBimThreeScene(elements, materials, families, projectName, levels);
  const meshes = extractWorldMeshesFromScene(sceneGroup);
  disposeSceneGroup(sceneGroup);

  const safeTitle = String(projectName || '3D-PR4Y').replace(/"/g, "'");
  const lines = [
    '# -*- coding: utf-8 -*-',
    `# ============================================================================`,
    `# 3D-PR4Y Architectural BIM -> Blender Python Script (bpy)`,
    `# Project : ${safeTitle}`,
    `# Exported: ${new Date().toISOString()}`,
    `# Software: 3D-PR4Y by Rory Prayana (roryprayana@yahoo.co.id)`,
    `# Cara pakai: Buka Blender -> Scripting -> Open -> pilih file ini -> Run Script`,
    `# ============================================================================`,
    'import bpy',
    'import math',
    '',
    '# 1. Reset scene & atur satuan Metrik (Meter)',
    'bpy.ops.wm.read_factory_settings(use_empty=True)',
    'scene = bpy.context.scene',
    'scene.unit_settings.system = "METRIC"',
    'scene.unit_settings.scale_length = 1.0',
    '',
    'collections_cache = {}',
    'materials_cache = {}',
    '',
    'def get_collection(cat_name):',
    '    col_name = f"3DPR4Y_{cat_name.upper()}"',
    '    if col_name not in collections_cache:',
    '        col = bpy.data.collections.new(col_name)',
    '        scene.collection.children.link(col)',
    '        collections_cache[col_name] = col',
    '    return collections_cache[col_name]',
    '',
    'def get_material(hex_key, r, g, b, roughness, metalness, alpha):',
    '    mat_name = f"Mat_{hex_key}_{int(alpha*100)}"',
    '    if mat_name in materials_cache:',
    '        return materials_cache[mat_name]',
    '    mat = bpy.data.materials.new(name=mat_name)',
    '    mat.use_nodes = True',
    '    bsdf = mat.node_tree.nodes.get("Principled BSDF")',
    '    if bsdf:',
    '        bsdf.inputs["Base Color"].default_value = (r, g, b, 1.0)',
    '        bsdf.inputs["Roughness"].default_value = roughness',
    '        bsdf.inputs["Metallic"].default_value = metalness',
    '        if alpha < 0.99:',
    '            if "Alpha" in bsdf.inputs:',
    '                bsdf.inputs["Alpha"].default_value = alpha',
    '            if "Transmission Weight" in bsdf.inputs:',
    '                bsdf.inputs["Transmission Weight"].default_value = 0.65',
    '    materials_cache[mat_name] = mat',
    '    return mat',
    '',
    'def create_mesh_object(name, category, verts, faces, hex_key, r, g, b, roughness, metalness, alpha):',
    '    mesh = bpy.data.meshes.new(name)',
    '    mesh.from_pydata(verts, [], faces)',
    '    mesh.update()',
    '    obj = bpy.data.objects.new(name, mesh)',
    '    get_collection(category).objects.link(obj)',
    '    mat = get_material(hex_key, r, g, b, roughness, metalness, alpha)',
    '    obj.data.materials.append(mat)',
    '    return obj',
    '',
    '# 2. Bangun Seluruh Geometri BIM (Konversi Y-Up Three.js -> Z-Up Blender: x, -z, y)',
  ];

  meshes.forEach((m, idx) => {
    const cleanName = `${m.name}_${idx + 1}`.replace(/[^a-zA-Z0-9_-]/g, '_');
    // Konversi Y-up -> Z-up Blender: (x, y, z) => (x, -z, y)
    const vertsStr = m.verts.map(([x, y, z]) => `(${x},${Number((-z).toFixed(4))},${y})`).join(',');
    const facesStr = m.faces.map(([a, b, c]) => `(${a},${b},${c})`).join(',');
    lines.push(
      `create_mesh_object("${cleanName}", "${m.bimType}", [${vertsStr}], [${facesStr}], "${m.colorHex.replace('#', '')}", ${m.rgb[0]}, ${m.rgb[1]}, ${m.rgb[2]}, ${m.roughness}, ${m.metalness}, ${m.opacity})`
    );
  });

  lines.push(
    '',
    '# 3. Tambah Cahaya Matahari & Kamera Arsitektur Otomatis',
    'sun_data = bpy.data.lights.new(name="Sun_3DPR4Y", type="SUN")',
    'sun_data.energy = 3.5',
    'sun_obj = bpy.data.objects.new(name="Sun_3DPR4Y", object_data=sun_data)',
    'scene.collection.objects.link(sun_obj)',
    'sun_obj.location = (12.0, -14.0, 18.0)',
    'sun_obj.rotation_euler = (math.radians(48), math.radians(15), math.radians(32))',
    '',
    'cam_data = bpy.data.cameras.new(name="Cam_3DPR4Y")',
    'cam_data.lens = 35',
    'cam_obj = bpy.data.objects.new(name="Cam_3DPR4Y", object_data=cam_data)',
    'scene.collection.objects.link(cam_obj)',
    'cam_obj.location = (13.0, -14.0, 8.5)',
    'cam_obj.rotation_euler = (math.radians(64), 0.0, math.radians(42))',
    'scene.camera = cam_obj',
    '',
    'print("3D-PR4Y Blender Scene berhasil dibangun! Total mesh:", ' + meshes.length + ')'
  );
  if (fullState) {
    const b64 = encodePr4yProjectBase64(fullState);
    if (b64) lines.push('', `# ${PR4Y_EMBED_START}${b64}${PR4Y_EMBED_END}`);
  }

  const filename = `${sanitizeSlug(projectName)}-blender.py`;
  triggerBlobDownload(new Blob([lines.join('\n')], { type: 'text/x-python;charset=utf-8' }), filename);
  return { ok: true, filename, meshCount: meshes.length };
}

/**
 * 3. EXPORT SKETCHUP COLLADA (.dae) — Format 3D Native yang langsung dibuka SketchUp (File -> Import -> .dae)
 */
export function exportToSketchUpDAE(elements, materials, families = [], projectName = '3D-PR4Y', levels = [], fullState = null) {
  const sceneGroup = buildBimThreeScene(elements, materials, families, projectName, levels);
  const meshes = extractWorldMeshesFromScene(sceneGroup);
  disposeSceneGroup(sceneGroup);

  const effectsXml = [];
  const materialsXml = [];
  const geometriesXml = [];
  const nodesXml = [];
  const seenMats = new Map();

  meshes.forEach((m, idx) => {
    const matKey = `mat_${m.colorHex.replace('#', '')}_${Math.round(m.opacity * 100)}`;
    if (!seenMats.has(matKey)) {
      seenMats.set(matKey, true);
      effectsXml.push(`
    <effect id="${matKey}_eff">
      <profile_COMMON>
        <technique sid="common">
          <lambert>
            <diffuse><color>${m.rgb[0]} ${m.rgb[1]} ${m.rgb[2]} ${m.opacity}</color></diffuse>
            <transparency><float>${m.opacity}</float></transparency>
          </lambert>
        </technique>
      </profile_COMMON>
    </effect>`);
      materialsXml.push(`
    <material id="${matKey}" name="${matKey}">
      <instance_effect url="#${matKey}_eff" />
    </material>`);
    }

    const geomId = `geom_${idx}`;
    const nodeName = escXml(`${m.name}_${idx + 1}`.replace(/[^a-zA-Z0-9_-]/g, '_'));
    const posFlat = m.verts.map((v) => `${v[0]} ${v[1]} ${v[2]}`).join(' ');
    const idxFlat = m.faces.map((f) => `${f[0]} ${f[1]} ${f[2]}`).join(' ');

    geometriesXml.push(`
    <geometry id="${geomId}" name="${nodeName}">
      <mesh>
        <source id="${geomId}_pos">
          <float_array id="${geomId}_pos_arr" count="${m.verts.length * 3}">${posFlat}</float_array>
          <technique_common>
            <accessor source="#${geomId}_pos_arr" count="${m.verts.length}" stride="3">
              <param name="X" type="float" />
              <param name="Y" type="float" />
              <param name="Z" type="float" />
            </accessor>
          </technique_common>
        </source>
        <vertices id="${geomId}_verts">
          <input semantic="POSITION" source="#${geomId}_pos" />
        </vertices>
        <triangles count="${m.faces.length}" material="${matKey}">
          <input semantic="VERTEX" source="#${geomId}_verts" offset="0" />
          <p>${idxFlat}</p>
        </triangles>
      </mesh>
    </geometry>`);

    nodesXml.push(`
      <node id="node_${idx}" name="${nodeName}" type="NODE">
        <instance_geometry url="#${geomId}">
          <bind_material>
            <technique_common>
              <instance_material symbol="${matKey}" target="#${matKey}" />
            </technique_common>
          </bind_material>
        </instance_geometry>
      </node>`);
  });

  const daeXml = `<?xml version="1.0" encoding="utf-8"?>
<COLLADA xmlns="http://www.collada.org/2005/11/COLLADASchema" version="1.4.1">
  <asset>
    <contributor>
      <author>Rory Prayana</author>
      <authoring_tool>3D-PR4Y Architectural BIM Studio v16.0</authoring_tool>
    </contributor>
    <created>${new Date().toISOString()}</created>
    <modified>${new Date().toISOString()}</modified>
    <unit name="meter" meter="1" />
    <up_axis>Y_UP</up_axis>
  </asset>
  <library_effects>${effectsXml.join('')}
  </library_effects>
  <library_materials>${materialsXml.join('')}
  </library_materials>
  <library_geometries>${geometriesXml.join('')}
  </library_geometries>
  <library_visual_scenes>
    <visual_scene id="Scene_3DPR4Y" name="${escXml(projectName)}">${nodesXml.join('')}
    </visual_scene>
  </library_visual_scenes>
  <scene>
    <instance_visual_scene url="#Scene_3DPR4Y" />
  </scene>
  ${fullState ? `<!-- ${PR4Y_EMBED_START}${encodePr4yProjectBase64(fullState)}${PR4Y_EMBED_END} -->` : ''}
</COLLADA>`;

  const filename = `${sanitizeSlug(projectName)}-sketchup.dae`;
  triggerBlobDownload(new Blob([daeXml], { type: 'model/vnd.collada+xml;charset=utf-8' }), filename);
  return { ok: true, filename, meshCount: meshes.length };
}

/**
 * 4. EXPORT SKETCHUP RUBY SCRIPT (.rb) — Bangun Native SketchUp Groups, Tags & Materials untuk disimpan ke .SKP
 */
export function exportToSketchUpRuby(elements, materials, families = [], projectName = '3D-PR4Y', levels = [], fullState = null) {
  const sceneGroup = buildBimThreeScene(elements, materials, families, projectName, levels);
  const meshes = extractWorldMeshesFromScene(sceneGroup);
  disposeSceneGroup(sceneGroup);

  const lines = [
    '# encoding: UTF-8',
    '# ============================================================================',
    `# 3D-PR4Y -> SketchUp Native Ruby Builder (.rb -> Save As .SKP)`,
    `# Project : ${String(projectName || '3D-PR4Y').replace(/"/g, "'")}`,
    '# Developer: Rory Prayana (roryprayana@yahoo.co.id)',
    '# Cara pakai di SketchUp: Window -> Ruby Console -> ketik: load "path/file.rb"',
    '# ============================================================================',
    'model = Sketchup.active_model',
    'model.start_operation("Import 3D-PR4Y BIM Model", true)',
    'entities = model.active_entities',
    'mats = model.materials',
    'layers = model.layers',
    '',
    'def pr4y_get_mat(mats, hex_str, r, g, b, alpha)',
    '  name = "3DPR4Y_#{hex_str}_#{(alpha * 100).to_i}"',
    '  m = mats[name] || mats.add(name)',
    '  m.color = Sketchup::Color.new((r * 255).to_i, (g * 255).to_i, (b * 255).to_i)',
    '  m.alpha = alpha',
    '  m',
    'end',
    '',
    'def pr4y_add_mesh(entities, layers, mats, name, tag_name, verts_m, faces_idx, hex_str, r, g, b, alpha)',
    '  grp = entities.add_group',
    '  grp.name = name',
    '  tag = layers["3DPR4Y_#{tag_name.upcase}"] || layers.add("3DPR4Y_#{tag_name.upcase}")',
    '  grp.layer = tag',
    '  mat = pr4y_get_mat(mats, hex_str, r, g, b, alpha)',
    '  pm = Geom::PolygonMesh.new',
    '  pts = verts_m.map { |v| Geom::Point3d.new(v[0].m, v[1].m, v[2].m) }',
    '  faces_idx.each do |f|',
    '    p0, p1, p2 = pts[f[0]], pts[f[1]], pts[f[2]]',
    '    next if p0.nil? || p1.nil? || p2.nil? || p0 == p1 || p1 == p2 || p2 == p0',
    '    pm.add_polygon(p0, p1, p2)',
    '  end',
    '  grp.entities.fill_from_mesh(pm, true, 0, mat, mat)',
    '  grp.material = mat',
    'end',
    '',
  ];

  meshes.forEach((m, idx) => {
    const cleanName = `${m.name}_${idx + 1}`.replace(/[^a-zA-Z0-9_-]/g, '_');
    // SketchUp menggunakan Z-Up: (x, y, z) Three.js -> [x, -z, y] meter
    const vertsArr = m.verts.map(([x, y, z]) => `[${x},${Number((-z).toFixed(4))},${y}]`).join(',');
    const facesArr = m.faces.map(([a, b, c]) => `[${a},${b},${c}]`).join(',');
    lines.push(
      `pr4y_add_mesh(entities, layers, mats, "${cleanName}", "${m.bimType}", [${vertsArr}], [${facesArr}], "${m.colorHex.replace('#', '')}", ${m.rgb[0]}, ${m.rgb[1]}, ${m.rgb[2]}, ${m.opacity})`
    );
  });

  lines.push(
    '',
    'model.commit_operation',
    'model.active_view.zoom_extents',
    'UI.messagebox("3D-PR4Y Model berhasil diimpor ke SketchUp! Anda dapat langsung File -> Save As (.skp).")'
  );
  if (fullState) {
    const b64 = encodePr4yProjectBase64(fullState);
    if (b64) lines.push('', `# ${PR4Y_EMBED_START}${b64}${PR4Y_EMBED_END}`);
  }

  const filename = `${sanitizeSlug(projectName)}-sketchup.rb`;
  triggerBlobDownload(new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' }), filename);
  return { ok: true, filename, meshCount: meshes.length };
}
