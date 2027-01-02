import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { useThree, useFrame } from '@react-three/fiber';
import {
  Footprints,
  Layers,
  LogOut,
  Eye,
  Edit3,
  DoorOpen,
  Armchair,
  BedDouble,
  User,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useBimStore } from '../store/useBimStore';
import { resolveWalkRole } from './WalkInteractionCard';

const CAMERA_MODES = [
  { id: 'eye', label: 'Mata' },
  { id: 'back', label: 'Belakang' },
  { id: 'front', label: 'Depan' },
  { id: 'top', label: 'Atas' },
];

const SPEED_MODES = [
  { id: 'slow', label: 'Santai', speed: 2.2 },
  { id: 'normal', label: 'Normal', speed: 3.8 },
  { id: 'fast', label: 'Cepat', speed: 6.0 },
];

const AVATAR_PRESETS = [
  { id: 'blazer_pink', label: 'Blazer Pink', top: '#f4a4b8', bottom: '#476b99', skin: '#f1c7a7', hair: '#2a1d17' },
  { id: 'kemeja_biru', label: 'Kemeja Biru', top: '#3b82f6', bottom: '#1e293b', skin: '#e8bc99', hair: '#1e1b18' },
  { id: 'casual_hitam', label: 'Casual Hitam', top: '#334155', bottom: '#0f172a', skin: '#efc3a1', hair: '#231a15' },
  { id: 'krem_santai', label: 'Krem Santai', top: '#e7d5bc', bottom: '#57534e', skin: '#e4b793', hair: '#3b2820' },
];

// Bus state ringan agar HUD & Rig 3D sinkron tanpa menambah re-render ke useBimStore
const tourState = {
  camMode: 'back', // 'eye' | 'back' | 'front' | 'top'
  speedMode: 'normal',
  heightCm: 165,
  avatarId: 'blazer_pink',
  keepCameraOnExit: false,
  sitting: false,
  lying: false,
  nearbyDoor: null, // { id, name, isOpen }
  nearbySeat: null, // { id, name, role, x, y, z, topY, rotY, dims }
  listeners: new Set(),
};

function notifyTour() {
  tourState.listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // ignore
    }
  });
}

function updateTour(patch) {
  let changed = false;
  for (const key of Object.keys(patch)) {
    if (tourState[key] !== patch[key]) {
      tourState[key] = patch[key];
      changed = true;
    }
  }
  if (changed) notifyTour();
}

function useTourState() {
  const [, setTick] = useState(0);
  useEffect(() => {
    const fn = () => setTick((t) => t + 1);
    tourState.listeners.add(fn);
    return () => {
      tourState.listeners.delete(fn);
    };
  }, []);
  return tourState;
}

const STRUCTURAL_TYPES = new Set([
  'wall', 'glassWall', 'curvedWall', 'floor', 'roof', 'sengRoof',
  'door', 'window', 'ceiling', 'column', 'beam', 'foundation', 'stair', 'room',
]);

function getWalkInteractRole(el) {
  if (!el || !el.position || !el.dimensions) return 'none';
  if (STRUCTURAL_TYPES.has(el.type)) return 'none';
  return resolveWalkRole(el);
}

function isSeatingElement(el) {
  return getWalkInteractRole(el) !== 'none';
}

function getDoorWorldInfo(door, wallMap) {
  if (!door) return null;
  const dw = Number(door.dimensions?.[0]) || 0.9;
  const dh = Number(door.dimensions?.[1]) || 2.1;
  const isOpen =
    Number(door.openRatio ?? 0) > 0.25 ||
    door.doorStyle === 'empty_opening' ||
    door.doorStyle === 'empty_arch';

  const host = door.hostId ? wallMap.get(door.hostId) : null;
  if (host && host.position) {
    const rotY = Number(host.rotation?.[1]) || 0;
    const offset = Number(door.offsetAlongWall ?? door.offset ?? 0);
    // Three.js rotation.y transform: local (offset, 0, 0) -> world
    const cos = Math.cos(rotY);
    const sin = Math.sin(rotY);
    const wx = (Number(host.position[0]) || 0) + offset * cos;
    const wz = (Number(host.position[2]) || 0) - offset * sin;
    const wy = (Number(host.position[1]) || 0) - (Number(host.dimensions?.[1]) || 3) * 0.5 + dh * 0.5;
    return { id: door.id, name: door.name || 'Pintu', x: wx, y: wy, z: wz, width: dw, height: dh, hostId: host.id, offset, rotY, isOpen };
  }

  return {
    id: door.id,
    name: door.name || 'Pintu',
    x: Number(door.position?.[0]) || 0,
    y: Number(door.position?.[1]) || dh * 0.5,
    z: Number(door.position?.[2]) || 0,
    width: dw,
    height: dh,
    hostId: null,
    offset: 0,
    rotY: Number(door.rotation?.[1]) || 0,
    isOpen,
  };
}

function checkWallCollision(nx, nz, playerY, walls, doorsByHost, allDoors = [], radius = 0.18) {
  // Jika posisi tepat di dalam bukaan pintu mana pun yang terbuka, selalu izinkan lewat
  for (let dIdx = 0; dIdx < allDoors.length; dIdx++) {
    const d = allDoors[dIdx];
    if (!d.isOpen) continue;
    if (Math.abs(d.y - (playerY + 1.0)) > 2.2) continue;
    const ddx = nx - d.x;
    const ddz = nz - d.z;
    const dCos = Math.cos(d.rotY || 0);
    const dSin = Math.sin(d.rotY || 0);
    const dlx = ddx * dCos - ddz * dSin;
    const dlz = ddx * dSin + ddz * dCos;
    if (Math.abs(dlx) < Math.max(0.45, d.width * 0.52 + 0.08) && Math.abs(dlz) < 0.72) {
      return false;
    }
  }

  for (let i = 0; i < walls.length; i++) {
    const w = walls[i];
    if (!w?.position || !w?.dimensions) continue;
    const wx = Number(w.position[0]) || 0;
    const wy = Number(w.position[1]) || 0;
    const wz = Number(w.position[2]) || 0;
    const len = Number(w.dimensions[0]) || 1;
    const h = Number(w.dimensions[1]) || 3;
    const thick = Number(w.dimensions[2]) || 0.2;

    // Abaikan dinding di lantai lain
    if (playerY + 1.5 < wy - h * 0.5 || playerY + 0.2 > wy + h * 0.5) continue;

    const rotY = Number(w.rotation?.[1]) || 0;
    // Invers rotasi Y Three.js yang tepat: world -> local
    const cos = Math.cos(rotY);
    const sin = Math.sin(rotY);
    const dx = nx - wx;
    const dz = nz - wz;
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;

    const halfL = len * 0.5 + radius;
    const halfT = thick * 0.5 + radius;
    if (Math.abs(lx) < halfL && Math.abs(lz) < halfT) {
      // Cek apakah posisi berada di bukaan pintu yang TERBUKA pada dinding ini
      const hostDoors = doorsByHost.get(w.id);
      if (hostDoors) {
        let passedThroughOpenDoor = false;
        for (let j = 0; j < hostDoors.length; j++) {
          const d = hostDoors[j];
          if (!d.isOpen) continue;
          if (Math.abs(lx - d.offset) < Math.max(0.45, d.width * 0.52 + 0.08)) {
            passedThroughOpenDoor = true;
            break;
          }
        }
        if (passedThroughOpenDoor) continue;
      }
      return true;
    }
  }
  return false;
}

// Spring-arm camera collision: cegah kamera menembus tembok saat mode third-person (Belakang / Depan)
function resolveCameraWallCollision(originX, originZ, desiredX, desiredZ, playerY, walls, doorsByHost, allDoors) {
  const dx = desiredX - originX;
  const dz = desiredZ - originZ;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.2) return { x: desiredX, z: desiredZ };

  const stepSize = 0.14;
  const steps = Math.max(4, Math.ceil(dist / stepSize));
  let safeX = originX;
  let safeZ = originZ;

  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const tx = originX + dx * t;
    const tz = originZ + dz * t;
    if (checkWallCollision(tx, tz, playerY, walls, doorsByHost, allDoors, 0.2)) {
      // Berhenti sedikit di depan tembok agar tidak menembus bidang near-clip kamera
      const pullT = Math.max(0.12, (i - 1.2) / steps);
      return {
        x: originX + dx * pullT,
        z: originZ + dz * pullT,
      };
    }
    safeX = tx;
    safeZ = tz;
  }

  return { x: safeX, z: safeZ };
}

function sampleStairElevation(px, pz, baseElev, stairs) {
  for (let i = 0; i < stairs.length; i++) {
    const st = stairs[i];
    if (!st?.position || !st?.dimensions) continue;
    const sx = Number(st.position[0]) || 0;
    const sy = Number(st.position[1]) || 0;
    const sz = Number(st.position[2]) || 0;
    const sw = Number(st.dimensions[0]) || 1.2;
    const sh = Number(st.dimensions[1]) || 3.0;
    const sd = Number(st.dimensions[2]) || 3.0;
    const rotY = Number(st.rotation?.[1]) || 0;
    const cos = Math.cos(-rotY);
    const sin = Math.sin(-rotY);
    const dx = px - sx;
    const dz = pz - sz;
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;

    if (Math.abs(lx) <= sw * 0.55 && Math.abs(lz) <= sd * 0.55) {
      // Interpolasi elevasi sepanjang sumbu terpanjang tangga
      const along = sd >= sw ? (lz + sd * 0.5) / sd : (lx + sw * 0.5) / sw;
      const clamped = Math.max(0, Math.min(1, along));
      const stairBase = Math.max(0, sy - sh * 0.5);
      return stairBase + clamped * sh;
    }
  }
  return baseElev;
}

function ProceduralAvatar({ avatarId, heightCm, walkingRef, sittingRef, lyingRef, bedOffsetRef }) {
  const preset = AVATAR_PRESETS.find((p) => p.id === avatarId) || AVATAR_PRESETS[0];
  const scale = (Number(heightCm) || 165) / 165;
  const leftLegRef = useRef(null);
  const rightLegRef = useRef(null);
  const leftArmRef = useRef(null);
  const rightArmRef = useRef(null);
  const bodyRef = useRef(null);
  const phaseRef = useRef(0);

  useFrame((_, delta) => {
    const dt = Math.min(0.05, delta);
    const isLying = Boolean(lyingRef?.current);
    const isSitting = Boolean(sittingRef.current);
    const moveSpeed = walkingRef.current || 0;

    if (isLying) {
      if (bodyRef.current) {
        bodyRef.current.rotation.x = -Math.PI / 2;
        bodyRef.current.position.y = Math.max(0.18, Number(bedOffsetRef?.current) || 0.55);
        bodyRef.current.position.z = 0.72;
      }
      if (leftLegRef.current) leftLegRef.current.rotation.x = 0;
      if (rightLegRef.current) rightLegRef.current.rotation.x = 0;
      if (leftArmRef.current) leftArmRef.current.rotation.x = -0.08;
      if (rightArmRef.current) rightArmRef.current.rotation.x = -0.08;
      return;
    }

    if (bodyRef.current) {
      bodyRef.current.rotation.x = 0;
      bodyRef.current.position.z = 0;
    }

    if (isSitting) {
      if (bodyRef.current) bodyRef.current.position.y = -0.32;
      if (leftLegRef.current) leftLegRef.current.rotation.x = -1.45;
      if (rightLegRef.current) rightLegRef.current.rotation.x = -1.45;
      if (leftArmRef.current) leftArmRef.current.rotation.x = -0.45;
      if (rightArmRef.current) rightArmRef.current.rotation.x = -0.45;
      return;
    }

    if (bodyRef.current) bodyRef.current.position.y = 0;
    if (moveSpeed > 0.1) {
      phaseRef.current += dt * (moveSpeed > 4.2 ? 12.5 : 8.2);
      const swing = Math.sin(phaseRef.current) * (moveSpeed > 4.2 ? 0.68 : 0.44);
      if (leftLegRef.current) leftLegRef.current.rotation.x = swing;
      if (rightLegRef.current) rightLegRef.current.rotation.x = -swing;
      if (leftArmRef.current) leftArmRef.current.rotation.x = -swing * 0.7;
      if (rightArmRef.current) rightArmRef.current.rotation.x = swing * 0.7;
    } else {
      const damp = 1 - Math.exp(-12 * dt);
      if (leftLegRef.current) leftLegRef.current.rotation.x *= 1 - damp;
      if (rightLegRef.current) rightLegRef.current.rotation.x *= 1 - damp;
      if (leftArmRef.current) leftArmRef.current.rotation.x *= 1 - damp;
      if (rightArmRef.current) rightArmRef.current.rotation.x *= 1 - damp;
    }
  });

  return (
    <group scale={[scale, scale, scale]}>
      <group ref={bodyRef}>
        {/* Kepala & rambut */}
        <mesh position={[0, 1.54, 0]} castShadow>
          <sphereGeometry args={[0.125, 16, 14]} />
          <meshStandardMaterial color={preset.skin} roughness={0.72} />
        </mesh>
        <mesh position={[0, 1.59, 0.015]} castShadow>
          <sphereGeometry args={[0.132, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62]} />
          <meshStandardMaterial color={preset.hair} roughness={0.85} />
        </mesh>
        {/* Torso / atasan */}
        <mesh position={[0, 1.15, 0]} castShadow>
          <boxGeometry args={[0.36, 0.52, 0.2]} />
          <meshStandardMaterial color={preset.top} roughness={0.78} />
        </mesh>
        {/* Lengan kiri */}
        <group ref={leftArmRef} position={[-0.23, 1.35, 0]}>
          <mesh position={[0, -0.22, 0]} castShadow>
            <boxGeometry args={[0.1, 0.44, 0.11]} />
            <meshStandardMaterial color={preset.top} roughness={0.78} />
          </mesh>
          <mesh position={[0, -0.46, 0]}>
            <sphereGeometry args={[0.052, 10, 10]} />
            <meshStandardMaterial color={preset.skin} roughness={0.72} />
          </mesh>
        </group>
        {/* Lengan kanan */}
        <group ref={rightArmRef} position={[0.23, 1.35, 0]}>
          <mesh position={[0, -0.22, 0]} castShadow>
            <boxGeometry args={[0.1, 0.44, 0.11]} />
            <meshStandardMaterial color={preset.top} roughness={0.78} />
          </mesh>
          <mesh position={[0, -0.46, 0]}>
            <sphereGeometry args={[0.052, 10, 10]} />
            <meshStandardMaterial color={preset.skin} roughness={0.72} />
          </mesh>
        </group>
        {/* Kaki kiri */}
        <group ref={leftLegRef} position={[-0.095, 0.88, 0]}>
          <mesh position={[0, -0.41, 0]} castShadow>
            <boxGeometry args={[0.145, 0.78, 0.16]} />
            <meshStandardMaterial color={preset.bottom} roughness={0.85} />
          </mesh>
          <mesh position={[0, -0.83, -0.04]} castShadow>
            <boxGeometry args={[0.15, 0.08, 0.24]} />
            <meshStandardMaterial color="#1e293b" roughness={0.7} />
          </mesh>
        </group>
        {/* Kaki kanan */}
        <group ref={rightLegRef} position={[0.095, 0.88, 0]}>
          <mesh position={[0, -0.41, 0]} castShadow>
            <boxGeometry args={[0.145, 0.78, 0.16]} />
            <meshStandardMaterial color={preset.bottom} roughness={0.85} />
          </mesh>
          <mesh position={[0, -0.83, -0.04]} castShadow>
            <boxGeometry args={[0.15, 0.08, 0.24]} />
            <meshStandardMaterial color="#1e293b" roughness={0.7} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

/**
 * Rig 3D Live Tour Walkthrough:
 * - Anti-nembus tembok (dengan celah otomatis pada pintu yang dibuka)
 * - Tekan E: Buka/tutup pintu terdekat (mengubah openRatio 0 ↔ 1 pada BimElement)
 * - Tekan C: Duduk/berdiri di kursi/sofa terdekat
 * - Tekan V: Ganti kamera (Mata / Belakang / Depan / Atas)
 * - Tahan Shift: Lari cepat
 * - Naik tangga otomatis mengikuti elevasi elemen stair
 * - "Edit dari sini": Keluar tanpa me-reset kamera keluar ruangan
 */
export function FirstPersonWalkthroughRig() {
  const { camera, gl } = useThree();
  const walkthroughActive = useBimStore((s) => Boolean(s.walkthroughActive));
  const levels = useBimStore((s) => s.levels);
  const activeLevel = useBimStore((s) => s.activeLevel);
  const elements = useBimStore((s) => s.elements);
  const updateElement = useBimStore((s) => s.updateElement);
  const setWalkthroughActive = useBimStore((s) => s.setWalkthroughActive);
  const tour = useTourState();

  const keysRef = useRef({});
  const dragRef = useRef({ active: false, lastX: 0, lastY: 0, yaw: 0, pitch: -0.06 });
  const prevCamRef = useRef(null);
  const playerRef = useRef({ x: 0, y: 0, z: 6.2 });
  const avatarGroupRef = useRef(null);
  const walkingSpeedRef = useRef(0);
  const sittingRef = useRef(false);
  const lyingRef = useRef(false);
  const bedOffsetRef = useRef(0.55);
  const pointerTapRef = useRef({ x: 0, y: 0, down: false });
  const lastSeatReturnRef = useRef(null);
  const probeTimerRef = useRef(0);

  // Cache data tabrakan & interaksi ringan
  const sceneIndexRef = useRef({ walls: [], doors: [], doorsByHost: new Map(), stairs: [], seats: [] });
  useEffect(() => {
    const walls = [];
    const rawDoors = [];
    const stairs = [];
    const seats = [];
    const wallMap = new Map();

    for (let i = 0; i < (elements || []).length; i++) {
      const el = elements[i];
      if (!el) continue;
      if (el.type === 'wall' || el.type === 'glassWall') {
        walls.push(el);
        wallMap.set(el.id, el);
      } else if (el.type === 'door') {
        rawDoors.push(el);
      } else if (el.type === 'stair') {
        stairs.push(el);
      } else if (isSeatingElement(el)) {
        seats.push(el);
      }
    }

    const doors = rawDoors.map((d) => getDoorWorldInfo(d, wallMap)).filter(Boolean);
    const doorsByHost = new Map();
    for (let i = 0; i < doors.length; i++) {
      const d = doors[i];
      if (!d.hostId) continue;
      if (!doorsByHost.has(d.hostId)) doorsByHost.set(d.hostId, []);
      doorsByHost.get(d.hostId).push(d);
    }

    sceneIndexRef.current = { walls, doors, doorsByHost, stairs, seats };
  }, [elements]);

  useEffect(() => {
    if (!walkthroughActive) {
      if (prevCamRef.current && !tourState.keepCameraOnExit) {
        camera.position.copy(prevCamRef.current.pos);
        camera.quaternion.copy(prevCamRef.current.quat);
      }
      prevCamRef.current = null;
      tourState.keepCameraOnExit = false;
      sittingRef.current = false;
      lyingRef.current = false;
      updateTour({ sitting: false, lying: false, nearbyDoor: null, nearbySeat: null });
      return;
    }

    if (!prevCamRef.current) {
      prevCamRef.current = {
        pos: camera.position.clone(),
        quat: camera.quaternion.clone(),
      };
    }

    const lvl = levels.find((l) => l.id === activeLevel) || levels[0] || { elevation: 0 };
    const startY = Number(lvl.elevation || 0);
    playerRef.current = { x: playerRef.current.x || 0, y: startY, z: 6.2 };
    dragRef.current.yaw = 0;
    dragRef.current.pitch = -0.05;
    camera.rotation.order = 'YXZ';

    const onKeyDown = (e) => {
      const tag = (e.target && e.target.tagName) || '';
      const isTypingInput = ['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) || Boolean(e.target?.isContentEditable);
      if (isTypingInput) return;

      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight'].includes(e.code)) {
        keysRef.current[e.code] = true;
      }

      if (e.code === 'KeyV' && !e.repeat) {
        const idx = CAMERA_MODES.findIndex((m) => m.id === tourState.camMode);
        const next = CAMERA_MODES[(idx + 1) % CAMERA_MODES.length];
        updateTour({ camMode: next.id });
      } else if (e.code === 'KeyE' && !e.repeat) {
        const nd = tourState.nearbyDoor;
        if (nd && nd.id) {
          updateElement(nd.id, { openRatio: nd.isOpen ? 0 : 1 });
        }
      } else if (e.code === 'KeyC' && !e.repeat) {
        if (sittingRef.current || lyingRef.current) {
          sittingRef.current = false;
          lyingRef.current = false;
          if (lastSeatReturnRef.current) {
            playerRef.current.x = lastSeatReturnRef.current.x;
            playerRef.current.z = lastSeatReturnRef.current.z;
          }
          updateTour({ sitting: false, lying: false });
        } else if (tourState.nearbySeat) {
          const target = tourState.nearbySeat;
          lastSeatReturnRef.current = { x: playerRef.current.x, z: playerRef.current.z };
          playerRef.current.x = target.x;
          playerRef.current.z = target.z;
          if (target.role === 'bed') {
            bedOffsetRef.current = Math.max(0.28, (target.topY || playerRef.current.y + 0.55) - playerRef.current.y + 0.14);
            lyingRef.current = true;
            sittingRef.current = false;
            dragRef.current.pitch = 0.28;
            updateTour({ sitting: false, lying: true });
          } else {
            sittingRef.current = true;
            lyingRef.current = false;
            updateTour({ sitting: true, lying: false });
          }
        }
      } else if (e.code === 'Escape' && !e.repeat) {
        tourState.keepCameraOnExit = false;
        setWalkthroughActive(false);
      }
    };

    const onKeyUp = (e) => {
      keysRef.current[e.code] = false;
    };

    const dom = gl.domElement;
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const tmpBox = new THREE.Box3();
    const tmpMin = new THREE.Vector3();
    const tmpMax = new THREE.Vector3();
    const hitPt = new THREE.Vector3();

    const tryClickInteract = (clientX, clientY) => {
      const rect = dom.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);

      const candidates = sceneIndexRef.current.seats || [];
      let bestHit = null;
      let bestDist = 7.5;

      for (let i = 0; i < candidates.length; i += 1) {
        const el = candidates[i];
        const role = getWalkInteractRole(el);
        if (role === 'none') continue;
        const [ex = 0, ey = 0, ez = 0] = el.position || [0, 0, 0];
        const [ew = 0.8, eh = 0.8, ed = 0.8] = el.dimensions || [0.8, 0.8, 0.8];
        const rotY = Number(el.rotation?.[1] || 0);
        const absCos = Math.abs(Math.cos(rotY));
        const absSin = Math.abs(Math.sin(rotY));
        const halfX = absCos * (ew / 2) + absSin * (ed / 2) + 0.08;
        const halfZ = absCos * (ed / 2) + absSin * (ew / 2) + 0.08;
        tmpMin.set(ex - halfX, ey - eh / 2, ez - halfZ);
        tmpMax.set(ex + halfX, ey + eh / 2 + 0.1, ez + halfZ);
        tmpBox.set(tmpMin, tmpMax);

        if (raycaster.ray.intersectBox(tmpBox, hitPt)) {
          const dist = raycaster.ray.origin.distanceTo(hitPt);
          if (dist < bestDist) {
            bestDist = dist;
            bestHit = {
              id: el.id,
              name: el.walkLabel || el.name || (role === 'bed' ? 'Kasur' : 'Kursi'),
              role,
              x: ex,
              z: ez,
              topY: ey + eh / 2,
              rotY,
            };
          }
        }
      }

      if (!bestHit) return;
      if (sittingRef.current || lyingRef.current) {
        sittingRef.current = false;
        lyingRef.current = false;
        if (lastSeatReturnRef.current) {
          playerRef.current.x = lastSeatReturnRef.current.x;
          playerRef.current.z = lastSeatReturnRef.current.z;
        }
        updateTour({ sitting: false, lying: false });
        return;
      }
      lastSeatReturnRef.current = { x: playerRef.current.x, z: playerRef.current.z };
      playerRef.current.x = bestHit.x;
      playerRef.current.z = bestHit.z;
      if (bestHit.role === 'bed') {
        bedOffsetRef.current = Math.max(0.28, (bestHit.topY || playerRef.current.y + 0.55) - playerRef.current.y + 0.14);
        lyingRef.current = true;
        sittingRef.current = false;
        dragRef.current.pitch = 0.28;
        updateTour({ nearbySeat: bestHit, sitting: false, lying: true });
      } else {
        sittingRef.current = true;
        lyingRef.current = false;
        updateTour({ nearbySeat: bestHit, sitting: true, lying: false });
      }
    };

    const onPointerDown = (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      dragRef.current.active = true;
      dragRef.current.lastX = e.clientX;
      dragRef.current.lastY = e.clientY;
      pointerTapRef.current = { x: e.clientX, y: e.clientY, down: true };
    };
    const onPointerMove = (e) => {
      if (!dragRef.current.active) return;
      const dx = e.clientX - dragRef.current.lastX;
      const dy = e.clientY - dragRef.current.lastY;
      dragRef.current.lastX = e.clientX;
      dragRef.current.lastY = e.clientY;
      dragRef.current.yaw -= dx * 0.0048;
      dragRef.current.pitch = Math.max(-1.45, Math.min(1.48, dragRef.current.pitch - dy * 0.0038));
    };
    const onPointerUp = (e) => {
      dragRef.current.active = false;
      if (pointerTapRef.current.down) {
        const moved = Math.hypot(e.clientX - pointerTapRef.current.x, e.clientY - pointerTapRef.current.y);
        pointerTapRef.current.down = false;
        if (moved < 6) {
          tryClickInteract(e.clientX, e.clientY);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      keysRef.current = {};
    };
  }, [walkthroughActive, activeLevel, levels, camera, gl, updateElement, setWalkthroughActive]);

  useFrame((_, delta) => {
    if (!walkthroughActive) return;
    const dt = Math.min(0.05, delta);
    const k = keysRef.current;
    const idx = sceneIndexRef.current;

    const lvl = levels.find((l) => l.id === activeLevel) || levels[0] || { elevation: 0 };
    const baseElev = Number(lvl.elevation || 0);
    const speedObj = SPEED_MODES.find((s) => s.id === tourState.speedMode) || SPEED_MODES[1];
    const isSprinting = Boolean(k.ShiftLeft || k.ShiftRight);
    const moveVel = speedObj.speed * (isSprinting ? 1.85 : 1);

    const fwdX = -Math.sin(dragRef.current.yaw);
    const fwdZ = -Math.cos(dragRef.current.yaw);
    const rightX = Math.cos(dragRef.current.yaw);
    const rightZ = -Math.sin(dragRef.current.yaw);

    let mx = 0;
    let mz = 0;
    if (k.KeyW || k.ArrowUp) { mx += fwdX; mz += fwdZ; }
    if (k.KeyS || k.ArrowDown) { mx -= fwdX; mz -= fwdZ; }
    if (k.KeyD || k.ArrowRight) { mx += rightX; mz += rightZ; }
    if (k.KeyA || k.ArrowLeft) { mx -= rightX; mz -= rightZ; }

    const mag = Math.hypot(mx, mz);
    if (mag > 0.001) {
      if (sittingRef.current || lyingRef.current) {
        sittingRef.current = false;
        lyingRef.current = false;
        updateTour({ sitting: false, lying: false });
      }
      mx = (mx / mag) * moveVel * dt;
      mz = (mz / mag) * moveVel * dt;

      const p = playerRef.current;
      // Axis-sliding collision check (anti-nembus tembok, lolos saat pintu terbuka)
      if (!checkWallCollision(p.x + mx, p.z, p.y, idx.walls, idx.doorsByHost, idx.doors)) {
        p.x += mx;
      }
      if (!checkWallCollision(p.x, p.z + mz, p.y, idx.walls, idx.doorsByHost, idx.doors)) {
        p.z += mz;
      }
      walkingSpeedRef.current = moveVel;
    } else {
      walkingSpeedRef.current = 0;
    }

    // Ikuti elevasi tangga otomatis
    const targetY = sampleStairElevation(playerRef.current.x, playerRef.current.z, baseElev, idx.stairs);
    playerRef.current.y += (targetY - playerRef.current.y) * Math.min(1, dt * 10);

    // Posisi avatar 3D
    if (avatarGroupRef.current) {
      avatarGroupRef.current.position.set(playerRef.current.x, playerRef.current.y, playerRef.current.z);
      avatarGroupRef.current.rotation.y = dragRef.current.yaw;
    }

    // Posisi kamera sesuai mode ('eye' | 'back' | 'front' | 'top')
    const baseEye = (Number(tourState.heightCm) || 165) / 100;
    const eyeHeight = lyingRef.current
      ? Math.max(0.45, bedOffsetRef.current + 0.14)
      : baseEye - (sittingRef.current ? 0.52 : 0.08);
    const p = playerRef.current;
    const mode = tourState.camMode;

    if (mode === 'eye') {
      camera.position.set(p.x, p.y + eyeHeight, p.z);
      camera.rotation.order = 'YXZ';
      camera.rotation.set(dragRef.current.pitch, dragRef.current.yaw, 0);
    } else if (mode === 'back') {
      const dist = 2.65;
      const desiredX = p.x - fwdX * dist;
      const desiredZ = p.z - fwdZ * dist;
      const safe = resolveCameraWallCollision(p.x, p.z, desiredX, desiredZ, p.y, idx.walls, idx.doorsByHost, idx.doors);
      const camDist = Math.hypot(safe.x - p.x, safe.z - p.z);
      const camY = p.y + eyeHeight + (camDist < 1.1 ? 0.12 : 0.55) - Math.sin(dragRef.current.pitch) * Math.min(1.1, camDist * 0.45);
      camera.position.lerp(new THREE.Vector3(safe.x, Math.max(p.y + 0.65, camY), safe.z), Math.min(1, dt * 16));
      camera.lookAt(p.x, p.y + eyeHeight * 0.85, p.z);
    } else if (mode === 'front') {
      const dist = 2.55;
      const desiredX = p.x + fwdX * dist;
      const desiredZ = p.z + fwdZ * dist;
      const safe = resolveCameraWallCollision(p.x, p.z, desiredX, desiredZ, p.y, idx.walls, idx.doorsByHost, idx.doors);
      camera.position.lerp(new THREE.Vector3(safe.x, p.y + eyeHeight + 0.28, safe.z), Math.min(1, dt * 16));
      camera.lookAt(p.x, p.y + eyeHeight * 0.78, p.z);
    } else if (mode === 'top') {
      camera.position.lerp(new THREE.Vector3(p.x - fwdX * 0.4, p.y + 6.8, p.z - fwdZ * 0.4), Math.min(1, dt * 10));
      camera.lookAt(p.x, p.y + 0.8, p.z);
    }

    // Cek pintu & kursi terdekat (~8x/detik supaya sangat ringan)
    probeTimerRef.current += dt;
    if (probeTimerRef.current >= 0.12) {
      probeTimerRef.current = 0;

      let bestDoor = null;
      let bestDoorDist = 3.2;
      for (let i = 0; i < idx.doors.length; i++) {
        const d = idx.doors[i];
        const dist = Math.hypot(d.x - p.x, d.z - p.z);
        if (dist < bestDoorDist && Math.abs(d.y - (p.y + 1.0)) < 2.2) {
          bestDoorDist = dist;
          bestDoor = { id: d.id, name: d.name, isOpen: d.isOpen };
        }
      }

      let bestSeat = null;
      let bestSeatDist = 3.2;
      for (let i = 0; i < idx.seats.length; i++) {
        const s = idx.seats[i];
        const role = getWalkInteractRole(s);
        if (role === 'none') continue;
        const sx = Number(s.position[0]) || 0;
        const sz = Number(s.position[2]) || 0;
        const sy = Number(s.position[1]) || 0;
        const sh = Number(s.dimensions?.[1]) || 0.7;
        const maxRange = role === 'bed' ? 3.2 : 2.3;
        const dist = Math.hypot(sx - p.x, sz - p.z);
        if (dist < Math.min(bestSeatDist, maxRange) && Math.abs(sy - p.y) < 1.8) {
          bestSeatDist = dist;
          bestSeat = {
            id: s.id,
            name: s.walkLabel || s.name || (role === 'bed' ? 'Kasur' : 'Kursi'),
            role,
            x: sx,
            z: sz,
            topY: sy + sh / 2,
            rotY: Number(s.rotation?.[1] || 0),
          };
        }
      }

      const doorChanged =
        (bestDoor?.id || null) !== (tourState.nearbyDoor?.id || null) ||
        Boolean(bestDoor?.isOpen) !== Boolean(tourState.nearbyDoor?.isOpen);
      const seatChanged =
        (bestSeat?.id || null) !== (tourState.nearbySeat?.id || null) ||
        (bestSeat?.name || '') !== (tourState.nearbySeat?.name || '') ||
        (bestSeat?.role || '') !== (tourState.nearbySeat?.role || '');

      if (doorChanged || seatChanged) {
        updateTour({ nearbyDoor: bestDoor, nearbySeat: bestSeat });
      }
    }
  });

  if (!walkthroughActive) return null;

  return (
    <group ref={avatarGroupRef} visible={tour.camMode !== 'eye'}>
      <ProceduralAvatar
        avatarId={tour.avatarId}
        heightCm={tour.heightCm}
        walkingRef={walkingSpeedRef}
        sittingRef={sittingRef}
        lyingRef={lyingRef}
        bedOffsetRef={bedOffsetRef}
      />
    </group>
  );
}

export default function FirstPersonWalkthrough() {
  const walkthroughActive = useBimStore((s) => Boolean(s.walkthroughActive));
  const setWalkthroughActive = useBimStore((s) => s.setWalkthroughActive);
  const levels = useBimStore((s) => s.levels);
  const activeLevel = useBimStore((s) => s.activeLevel);
  const setActiveLevel = useBimStore((s) => s.setActiveLevel);
  const updateElement = useBimStore((s) => s.updateElement);
  const tour = useTourState();
  const [showSettings, setShowSettings] = useState(false);

  if (!walkthroughActive) return null;

  return (
    <>
      {/* Petunjuk Tombol Singkat (Kiri Bawah di atas bar) */}
      <div className="fixed top-20 left-1/2 -translate-x-1/2 z-40 pointer-events-none flex items-center gap-2 px-3 py-1 rounded-full bg-slate-950/75 border border-slate-700/80 text-[10.5px] text-slate-200 backdrop-blur">
        <span><b className="text-cyan-300">WASD</b> Jalan</span>
        <span className="text-slate-600">•</span>
        <span><b className="text-cyan-300">Shift</b> Lari</span>
        <span className="text-slate-600">•</span>
        <span><b className="text-amber-300">E</b> Pintu</span>
        <span className="text-slate-600">•</span>
        <span><b className="text-emerald-300">C / Klik</b> Duduk / Tidur</span>
        <span className="text-slate-600">•</span>
        <span><b className="text-violet-300">V</b> Kamera</span>
        <span className="text-slate-600">•</span>
        <span><b className="text-rose-300">Esc</b> Selesai</span>
      </div>

      {/* Prompt Interaktif Kontekstual (E = Buka/Tutup Pintu, C/Klik = Duduk/Tidur/Berdiri/Bangun) */}
      {(tour.nearbyDoor || tour.nearbySeat || tour.sitting || tour.lying) && (
        <div className="fixed bottom-28 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2">
          {tour.nearbyDoor && (
            <button
              type="button"
              onClick={() => updateElement(tour.nearbyDoor.id, { openRatio: tour.nearbyDoor.isOpen ? 0 : 1 })}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-lg"
            >
              <DoorOpen size={14} />
              <span>E • {tour.nearbyDoor.isOpen ? 'Tutup' : 'Buka'} {tour.nearbyDoor.name}</span>
            </button>
          )}
          {(tour.nearbySeat || tour.sitting || tour.lying) && (
            <button
              type="button"
              onClick={() => {
                window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyC' }));
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold text-xs shadow-lg text-white ${
                tour.lying || tour.nearbySeat?.role === 'bed'
                  ? 'bg-violet-600 hover:bg-violet-500'
                  : 'bg-emerald-600 hover:bg-emerald-500'
              }`}
            >
              {tour.lying || tour.nearbySeat?.role === 'bed' ? <BedDouble size={14} /> : <Armchair size={14} />}
              <span>
                {tour.lying
                  ? 'C • Bangun'
                  : tour.sitting
                  ? 'C • Berdiri'
                  : tour.nearbySeat?.role === 'bed'
                  ? `C / Klik • Tidur di ${tour.nearbySeat?.name || 'Kasur'}`
                  : `C / Klik • Duduk di ${tour.nearbySeat?.name || 'Kursi'}`}
              </span>
            </button>
          )}
        </div>
      )}

      {/* Panel Pengaturan Karakter & Kecepatan (opsional expand) */}
      {showSettings && (
        <div
          className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 w-[320px] p-3 rounded-2xl bg-slate-950/95 border border-cyan-500/40 shadow-2xl backdrop-blur text-xs space-y-2.5"
          onKeyDown={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between">
            <span className="font-bold text-white flex items-center gap-1.5">
              <User size={13} className="text-cyan-300" /> Karakter & Kecepatan
            </span>
            <span className="text-[10.5px] text-slate-400">{tour.heightCm} cm</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {AVATAR_PRESETS.map((av) => (
              <button
                key={av.id}
                type="button"
                onClick={() => updateTour({ avatarId: av.id })}
                className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg border text-[10.5px] font-semibold transition ${
                  tour.avatarId === av.id
                    ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                    : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                }`}
              >
                <span className="w-3 h-3 rounded-full shrink-0 border border-white/30" style={{ backgroundColor: av.top }} />
                <span className="truncate">{av.label}</span>
              </button>
            ))}
          </div>
          <div>
            <div className="flex justify-between text-[10.5px] text-slate-300 mb-1">
              <span>Tinggi Badan</span>
              <span className="font-bold text-cyan-300">{tour.heightCm} cm</span>
            </div>
            <input
              type="range"
              min={150}
              max={185}
              step={1}
              value={tour.heightCm}
              onChange={(e) => updateTour({ heightCm: Number(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </div>
          <div className="flex items-center gap-1">
            {SPEED_MODES.map((sp) => (
              <button
                key={sp.id}
                type="button"
                onClick={() => updateTour({ speedMode: sp.id })}
                className={`flex-1 py-1 rounded-lg text-[10.5px] font-bold transition ${
                  tour.speedMode === sp.id ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {sp.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Bar Kontrol Live Tour Utama */}
      <div
        className="fixed bottom-12 left-1/2 -translate-x-1/2 z-50 flex flex-wrap items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-slate-950/95 border border-cyan-400/60 shadow-2xl backdrop-blur text-[11px]"
        onKeyDown={(e) => e.stopPropagation()}
      >
        <Footprints size={14} className="text-cyan-300 shrink-0" />

        {/* Kamera: Mata / Belakang / Depan / Atas */}
        <div className="flex items-center gap-0.5 bg-slate-900 p-0.5 rounded-lg border border-slate-700">
          <Eye size={11} className="text-slate-400 mx-1" />
          {CAMERA_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => updateTour({ camMode: m.id })}
              className={`px-2 py-0.5 rounded font-semibold transition ${
                tour.camMode === m.id ? 'bg-cyan-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {/* Tombol Expand Karakter/Tinggi/Kecepatan */}
        <button
          type="button"
          onClick={() => setShowSettings((v) => !v)}
          className={`flex items-center gap-1 px-2 py-1 rounded-lg font-semibold border transition ${
            showSettings ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200' : 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
          }`}
          title="Pilih Karakter, Tinggi Badan & Kecepatan"
        >
          <SlidersHorizontal size={12} />
          <span className="hidden sm:inline">Karakter</span>
          {showSettings ? <ChevronDown size={11} /> : <ChevronUp size={11} />}
        </button>

        {/* Level Lantai */}
        <div className="flex items-center gap-0.5 pl-1.5 border-l border-slate-700">
          <Layers size={11} className="text-amber-300" />
          {levels.map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => setActiveLevel(l.id)}
              className={`px-1.5 py-0.5 rounded font-bold text-[10px] ${
                l.id === activeLevel ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {l.id}
            </button>
          ))}
        </div>

        {/* Edit dari sini (Tetap di posisi interior sekarang) */}
        <button
          type="button"
          onClick={() => {
            tourState.keepCameraOnExit = true;
            setWalkthroughActive(false);
          }}
          className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center gap-1"
          title="Keluar ke mode edit tepat di posisi kamera interior ini tanpa kembali ke luar"
        >
          <Edit3 size={12} />
          <span className="hidden md:inline">Edit dari sini</span>
        </button>

        {/* Selesai / Kembali Orbit */}
        <button
          type="button"
          onClick={() => {
            tourState.keepCameraOnExit = false;
            setWalkthroughActive(false);
          }}
          className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold flex items-center gap-1"
        >
          <LogOut size={12} /> Selesai
        </button>
      </div>
    </>
  );
}
