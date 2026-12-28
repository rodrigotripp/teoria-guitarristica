import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export const canvas = document.getElementById('game') as HTMLCanvasElement;

export const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
// Más de 2 píxeles por píxel CSS no se nota a simple vista y encarece cada frame en pantallas muy densas
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);

export const scene = new THREE.Scene();
scene.background = new THREE.Color('#1e1e2e');

scene.add(new THREE.AmbientLight('#ffffff', 0.7));
const sun = new THREE.DirectionalLight('#ffffff', 2);
sun.position.set(5, 15, 10);
scene.add(sun);

export const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 200);
// Desde el lado del cejuelo y en alto: la perspectiva natural de quien toca
camera.position.set(0, 12, 11);

export const controls = new OrbitControls(camera, canvas);
// Apunta hacia la mitad del mástil, no al cejuelo, para que quepan más trastes en pantalla
controls.target.set(0, 0, -8);
controls.enableDamping = true;

addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
});
