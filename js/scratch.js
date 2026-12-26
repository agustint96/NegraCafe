// Llena `salida` leyendo la canción desde `aguja` (segundos) mientras la velocidad va de v0 a v1.
// Velocidad negativa = disco para atrás. Devuelve la nueva posición de la aguja.
function rascar(cancion, hzCancion, aguja, v0, v1, salida, hzSalida) {
  let pos = aguja * hzCancion;
  for (let i = 0; i < salida.length; i++) {
    const v = v0 + (v1 - v0) * (i / salida.length);
    const n = Math.floor(pos);
    const a = cancion[n] || 0;
    const b = cancion[n + 1] || 0;
    // Con el disco quieto no hay sonido.
    salida[i] = (a + (b - a) * (pos - n)) * Math.min(1, Math.abs(v));
    pos += (v * hzCancion) / hzSalida;
  }
  return pos / hzCancion;
}

if (typeof module !== "undefined") module.exports = rascar;
