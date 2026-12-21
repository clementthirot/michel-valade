// ?debug=hs : un clic sur la pièce écrit ses coordonnées dans la console, pour placer un point d'intérêt (pieces.ts).
import * as THREE from 'three';

const rounded = (point: THREE.Vector3) => point.toArray().map((value) => +value.toFixed(3));

export function logClickedPoint(
  { domElement }: THREE.WebGLRenderer,
  camera: THREE.Camera,
  scene: THREE.Scene,
) {
  domElement.addEventListener('click', (event) => {
    const rect = domElement.getBoundingClientRect();
    const pointer = new THREE.Vector2(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(pointer, camera);
    const pieces = scene.children.filter(({ name }) => name === 'chair' || name === 'bag');
    const hit = raycaster.intersectObjects(pieces, true)[0];
    if (!hit) return console.log('[hs] rien');
    let piece = hit.object;
    while (piece.parent && piece.parent !== scene) piece = piece.parent;
    const local = piece.worldToLocal(hit.point.clone());
    console.log('[hs]', piece.name, 'monde', rounded(hit.point), 'local', rounded(local));
  });
}
