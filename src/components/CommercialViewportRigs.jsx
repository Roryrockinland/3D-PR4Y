import { useEffect } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/**
 * 1x Baked Studio IBL (0 beban FPS)
 */
export default function CommercialViewportRigs() {
  const { gl, scene } = useThree();

  useEffect(() => {
    window.__PR4Y_THREE_SCENE__ = scene;
    let envRT = null;
    try {
      const pmrem = new THREE.PMREMGenerator(gl);
      envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
      scene.environment = envRT.texture;
      pmrem.dispose();
    } catch {
      // Abaikan jika WebGL context belum siap
    }
    return () => {
      if (envRT) envRT.dispose();
    };
  }, [gl, scene]);

  return null;
}
