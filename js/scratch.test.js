// Correr con: node js/scratch.test.js
const assert = require("assert");
const rascar = require("./scratch.js");

const cancion = Float32Array.from({ length: 100 }, (_, i) => i);
const salida = new Float32Array(10);

assert.strictEqual(rascar(cancion, 10, 5, 1, 1, salida, 10), 6);
assert.deepStrictEqual([...salida], [50, 51, 52, 53, 54, 55, 56, 57, 58, 59]);

assert.strictEqual(rascar(cancion, 10, 5, -1, -1, salida, 10), 4);
assert.deepStrictEqual([...salida], [50, 49, 48, 47, 46, 45, 44, 43, 42, 41]);

rascar(cancion, 10, 5, 0, 0, salida, 10);
assert(salida.every((s) => s === 0), "quieto = silencio");

rascar(cancion, 10, 0, -1, -1, salida, 10);
assert(salida.every(Number.isFinite), "antes del principio no rompe");
console.log("ok");
