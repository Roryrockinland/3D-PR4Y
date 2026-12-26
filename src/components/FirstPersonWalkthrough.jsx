import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useThree, useFrame } from '@react-three/fiber';
import { Footprints, Layers, LogOut } from 'lucide-react';
import { useBimStore } from '../store/useBimStore';

/**
 * Rig 3D First-Person Walkthrough (tinggi mata 1.65m di atas elevasi lantai aktif)
 * Mendukung W A S D / Panah, Drag Mouse & Sentuh 360°, serta pengembalian mulus ke OrbitControls.
 */
export function FirstPersonWalkthroughRig() {
  const { camera, gl } = useThree();
  const walkthroughActive = useBimStore((s) => Boolean(s.walkthroughActive));
  const levels = useBimStore((s) => s.levels);
  const activeLevel = useBimStore((s) => s.activeLevel);

  const keysRef = useRef({});
  const dragRef = useRef({ active: false, lastX: 0, lastY: 0, yaw: 0, pitch: 0 });
  const prevCamRef = useRef(null);

  useEffect(() => {
    if (!walkthroughActive) {
      if (prevCamRef.current) {
        camera.position.copy(prevCamRef.current.pos);
        camera.quaternion.copy(prevCamRef.current.quat);
        prevCamRef.current = null;
      }
      return;
    }

    if (!prevCamRef.current) {
      prevCamRef.current = {
        pos: camera.position.clone(),
        quat: camera.quaternion.clone(),
      };
    }

    const lvl = levels.find((l) => l.id === activeLevel) || levels[0] || { elevation: 0 };
    const eyeY = Number((lvl.elevation || 0) + 1.65);
    camera.position.set(0, eyeY, 6.2);
    dragRef.current.yaw = 0;
    dragRef.current.pitch = -0.03;
    camera.rotation.order = 'YXZ';
    camera.rotation.set(dragRef.current.pitch, dragRef.current.yaw, 0);

    const onKeyDown = (e) => {
      const tag = (e.target && e.target.tagName) || '';
      const isTypingInput = ['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) || Boolean(e.target?.isContentEditable);
      if (isTypingInput) return;
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        keysRef.current[e.code] = true;
      }
    };
    const onKeyUp = (e) => {
      keysRef.current[e.code] = false;
    };

    const dom = gl.domElement;
    const onPointerDown = (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      dragRef.current.active = true;
      dragRef.current.lastX = e.clientX;
      dragRef.current.lastY = e.clientY;
    };
    const onPointerMove = (e) => {
      if (!dragRef.current.active) return;
      const dx = e.clientX - dragRef.current.lastX;
      const dy = e.clientY - dragRef.current.lastY;
      dragRef.current.lastX = e.clientX;
      dragRef.current.lastY = e.clientY;
      dragRef.current.yaw -= dx * 0.0045;
      dragRef.current.pitch = Math.max(-1.15, Math.min(1.15, dragRef.current.pitch - dy * 0.0038));
    };
    const onPointerUp = () => {
      dragRef.current.active = false;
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
  }, [walkthroughActive, activeLevel, levels, camera, gl]);

  useFrame((_, delta) => {
    if (!walkthroughActive) return;
    const dt = Math.min(0.05, delta);
    const speed = 3.6 * dt;
    const k = keysRef.current;

    camera.rotation.order = 'YXZ';
    camera.rotation.y = dragRef.current.yaw;
    camera.rotation.x = dragRef.current.pitch;
    camera.rotation.z = 0;

    const fwd = new THREE.Vector3(-Math.sin(dragRef.current.yaw), 0, -Math.cos(dragRef.current.yaw));
    const right = new THREE.Vector3(Math.cos(dragRef.current.yaw), 0, -Math.sin(dragRef.current.yaw));
    if (k.KeyW || k.ArrowUp) camera.position.addScaledVector(fwd, speed);
    if (k.KeyS || k.ArrowDown) camera.position.addScaledVector(fwd, -speed);
    if (k.KeyD || k.ArrowRight) camera.position.addScaledVector(right, speed);
    if (k.KeyA || k.ArrowLeft) camera.position.addScaledVector(right, -speed);
  });

  return null;
}

export default function FirstPersonWalkthrough() {
  const walkthroughActive = useBimStore((s) => Boolean(s.walkthroughActive));
  const setWalkthroughActive = useBimStore((s) => s.setWalkthroughActive);
  const levels = useBimStore((s) => s.levels);
  const activeLevel = useBimStore((s) => s.activeLevel);
  const setActiveLevel = useBimStore((s) => s.setActiveLevel);

  if (!walkthroughActive) return null;

  const curLvl = levels.find((l) => l.id === activeLevel) || levels[0] || { elevation: 0 };

  return (
    <div
      className="fixed bottom-14 left-1/2 -translate-x-1/2 z-50 flex flex-wrap items-center gap-2 px-4 py-2 rounded-2xl bg-slate-950/92 border border-cyan-400/70 shadow-2xl backdrop-blur text-xs"
      onKeyDown={(e) => e.stopPropagation()}
    >
      <Footprints size={15} className="text-cyan-300" />
      <span className="font-bold text-white">
        Walkthrough (Mata +{((curLvl.elevation || 0) + 1.65).toFixed(2)}m): W/A/S/D atau Panah • Drag 360°
      </span>
      <div className="flex items-center gap-1 pl-2 border-l border-slate-700">
        <Layers size={12} className="text-amber-300" />
        {levels.map((l) => (
          <button
            key={l.id}
            onClick={() => setActiveLevel(l.id)}
            className={
              'px-2 py-0.5 rounded font-bold text-[10.5px] ' +
              (l.id === activeLevel ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300 hover:bg-slate-700')
            }
          >
            {l.id}
          </button>
        ))}
      </div>
      <button
        onClick={() => setWalkthroughActive(false)}
        className="ml-1 px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold flex items-center gap-1"
      >
        <LogOut size={12} /> Orbit
      </button>
    </div>
  );
}
