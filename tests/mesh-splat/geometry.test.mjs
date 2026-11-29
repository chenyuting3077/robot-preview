import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../../packages/mesh-splat/node_modules/three/build/three.module.js';
import { flatNormals, percentile, heights, denseCore } from '../../packages/mesh-splat/webview/geometry.mjs';
import { colorize, colorRange } from '../../packages/mesh-splat/webview/color.mjs';

test('flatNormals equals computeVertexNormals on non-indexed triangles', () => {
    const positions = new Float32Array(Array.from({ length: 9 * 500 }, () => Math.random() * 10 - 5));
    positions.set([0, 0, 0, 1, 0, 0, 2, 0, 0], 0); // a degenerate triangle
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.computeVertexNormals();
    assert.deepEqual(Array.from(flatNormals(positions)), Array.from(geometry.attributes.normal.array));
});

test('percentile gives the same value as sorting', () => {
    const values = Float32Array.from({ length: 10007 }, () => Math.random() * 100 - 50);
    const sorted = Array.from(values).sort((a, b) => a - b);
    for (const q of [0, 0.02, 0.5, 0.98, 1]) {
        assert.equal(percentile(values.slice(), q), sorted[Math.floor((values.length - 1) * q)]);
    }
});

test('colorize spans turbo over the 2-98th percentile and clamps outliers', () => {
    const values = Float32Array.from({ length: 101 }, (_, i) => i);
    values[100] = 1e9;
    const colors = colorize(values);
    // The outlier gets the top color, the same as the 98th-percentile value.
    assert.deepEqual([...colors.subarray(300, 303)], [...colors.subarray(98 * 3, 99 * 3)]);
    assert.deepEqual([...colors.subarray(0, 3)], [...colors.subarray(6, 9)]);
    assert.notDeepEqual([...colors.subarray(0, 3)], [...colors.subarray(150, 153)]);
});

test('heights reads the signed up axis', () => {
    assert.deepEqual([...heights(new Float32Array([1, 2, 3, 4, 5, 6]), '-Y')], [-2, -5]);
});

test('colorize leaves NaN out of the range', () => {
    const values = Float32Array.from({ length: 50 }, (_, i) => (i % 2 ? NaN : i));
    const colors = colorize(values);
    assert.deepEqual([...colors.subarray(3, 6)], [...colors.subarray(0, 3)]);
    assert.notDeepEqual([...colors.subarray(0, 3)], [...colors.subarray(48 * 3, 49 * 3)]);
});

test('heights follow the placing matrix; colorRange spans every list', () => {
    // Translated by 10 up y and rotated so local z points along y.
    const matrix = [1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, 0, 10, 0, 1];
    assert.deepEqual([...heights(new Float32Array([0, 0, 2]), '+Y', matrix)], [12]);
    const [low, high] = colorRange([Float32Array.from({ length: 50 }, (_, i) => i), Float32Array.from({ length: 50 }, (_, i) => 100 + i)]);
    assert.ok(low < 5 && high > 140);
});


test('denseCore keeps an even cloud whole and frames a room inside a thin shell', () => {
    const even = [0, 1, 2].map(a => Float32Array.from({ length: 4096 }, (_, i) => ((i >> (4 * a)) & 15) / 16 * 10));
    assert.deepEqual(denseCore(even, 4096, [0, 0, 0], [10, 10, 10], 16), { min: [0, 0, 0], max: [10, 10, 10] });
    // A 2 m room at the origin inside a sphere 50 m out; with less than half the points the room is not taken alone.
    const shell = room => {
        const n = room + 1000;
        const axes = [0, 1, 2].map(() => new Float32Array(n));
        for (let i = 0; i < n; i++) {
            const u = Math.sin(i * 12.9898) * 43758.5453 % 1, v = Math.sin(i * 78.233) * 12345.678 % 1, w = Math.sin(i * 39.425) * 24634.6345 % 1;
            if (i < room) [u, v, w].forEach((value, a) => { axes[a][i] = value; });
            else {
                const z = v, r = Math.sqrt(1 - z * z), phi = Math.PI * u;
                [50 * r * Math.cos(phi), 50 * r * Math.sin(phi), 50 * z].forEach((value, a) => { axes[a][i] = value; });
            }
        }
        return denseCore(axes, n, [-50, -50, -50], [50, 50, 50]);
    };
    const core = shell(3000);
    for (let a = 0; a < 3; a++) assert.ok(core.max[a] - core.min[a] < 5, `axis ${a}: ${core.min[a]}..${core.max[a]}`);
    const thin = shell(500);
    assert.ok(thin.max[0] - thin.min[0] > 90);
});
