import * as THREE from 'three';

const _target = new THREE.Vector3();
const _offset = new THREE.Vector3();
const _upRef = new THREE.Vector3();
const _right = new THREE.Vector3();
const _camUp = new THREE.Vector3();
const _dir = new THREE.Vector3();

/**
 * Snaps a directional light's position to its own shadow-map texel grid in
 * light space so per-frame sun motion does not cause shadow edges to swim
 * across ground and masonry surfaces. Zero allocations per call.
 */
export function snapDirectionalLightToShadowTexels(light: THREE.DirectionalLight): void {
  const cam = light.shadow.camera;
  if (!(cam instanceof THREE.OrthographicCamera)) return;

  const mapW = light.shadow.mapSize.width;
  const mapH = light.shadow.mapSize.height;
  if (mapW <= 0 || mapH <= 0) return;

  const frustumW = cam.right - cam.left;
  const frustumH = cam.top - cam.bottom;
  const texelW = frustumW / mapW;
  const texelH = frustumH / mapH;
  if (texelW <= 0 || texelH <= 0) return;

  light.target.updateMatrixWorld();
  _target.setFromMatrixPosition(light.target.matrixWorld);

  _offset.subVectors(light.position, _target);
  const dist = _offset.length();
  if (dist < 1e-4) return;

  _dir.copy(_offset).divideScalar(dist);
  if (Math.abs(_dir.y) > 0.99) {
    _upRef.set(0, 0, 1);
  } else {
    _upRef.set(0, 1, 0);
  }

  _right.crossVectors(_upRef, _dir);
  if (_right.lengthSq() < 1e-8) return;
  _right.normalize();
  _camUp.crossVectors(_dir, _right).normalize();

  const worldX = _right.dot(light.position);
  const worldY = _camUp.dot(light.position);
  const snappedX = Math.round(worldX / texelW) * texelW;
  const snappedY = Math.round(worldY / texelH) * texelH;

  const dx = snappedX - worldX;
  const dy = snappedY - worldY;

  light.position.addScaledVector(_right, dx).addScaledVector(_camUp, dy);
  // Preserve exact distance along the target-to-light ray
  _offset.subVectors(light.position, _target);
  if (_offset.lengthSq() > 1e-8) {
    _offset.setLength(dist);
    light.position.copy(_target).add(_offset);
  }
}
