(() => {
  // Segundos. Los dos golpes son el mismo tiempo del compás (el 2): caen juntos y ahí se prende el vivo.
  // Para correrlos sin cruzar el ritmo, mover los dos la misma cantidad de pulsos (0,667 en el ensayo, 0,604 en el vivo).
  const inicioEnsayo = 3.2; // más bajo = intro más larga
  const golpeEnsayo = 27.51;
  const golpeVivo = 19.46; // un compás después de que arranca el solo de guitarra (17,04)
  const TEMPO_ENSAYO = 89.9;
  const TEMPO_VIVO = 99.4;
  const ACELERE = TEMPO_VIVO / TEMPO_ENSAYO;
  const PULSO = 60 / TEMPO_VIVO;
  const COMPAS = 4 * PULSO; // lo que dura la mezcla
  const PREVIA = 1; // el vivo arranca mudo antes, para engancharlo al pulso
  const inicioVivo = golpeVivo - COMPAS - PREVIA;

  // [pulso, brillo]: como un pop-up que se prende. No pasar de 3 destellos por segundo (fotosensibilidad).
  const PARPADEO = [[0, 0], [1, 0.35], [1.2, 0], [2, 0.6], [2.25, 0.05], [3, 0.8], [3.3, 0.1], [3.5, 0.6], [3.75, 0.15], [4, 1]];
  const sinParpadeo = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const SEGUNDOS_POR_ANCHO = 6; // cuánto tema recorre el mouse de punta a punta del video
  // Más bajos = scratch más grave.
  const TONO = 0.35;
  const VELOCIDAD_MAX = 1.2;
  const FILTRO_HZ = 1200;

  const popup = document.getElementById("mashup");
  const ensayo = document.getElementById("mashup-ensayo");
  const vivo = document.getElementById("mashup-vivo");
  const barra = document.getElementById("mashup-barra");
  const boton = document.getElementById("mashup-play");
  const modal = new bootstrap.Modal(popup);

  let audio, filtro, cancion, relojId, soltarId, ultimoX;
  let vivoSonando = false;
  let enVivo = false;
  let girando = false;
  let agarrado = false;
  let objetivo = 0;
  let seguido = 0; // va detrás del objetivo, suavizado
  let aguja = 0;
  let velocidad = 0;
  let proximo = 0;

  // Si falta algún video no hay metadata y el pop-up no aparece.
  Promise.all([ensayo, vivo].map((v) =>
    v.readyState ? v : new Promise((listo) => v.addEventListener("loadedmetadata", listo, { once: true }))
  )).then(() => {
    barra.max = vivo.duration;
    modal.show();
  });

  function reproducir(video) {
    video.play().catch((e) => {
      // El navegador no deja arrancar con sonido sin un clic.
      if (e.name === "NotAllowedError") boton.hidden = false;
      else if (e.name !== "AbortError") console.error(e);
    });
  }

  async function cargarCancion() {
    audio = new AudioContext();
    filtro = new BiquadFilterNode(audio, { type: "lowpass", frequency: FILTRO_HZ });
    filtro.connect(audio.destination);
    const respuesta = await fetch("videos/vivo.m4a"); // el mismo audio de vivo.mp4, sin bajar el video dos veces
    if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
    const datos = await respuesta.arrayBuffer();
    cancion = await new OfflineAudioContext(1, 1, 22050).decodeAudioData(datos);
  }

  function fusionar() {
    // Segundos reales hasta el golpe, con el ensayo ya acelerado.
    const falta = ensayo.ended ? 0 : (golpeEnsayo - ensayo.currentTime) / ACELERE;

    // El ensayo sube de a poco hasta el tempo del vivo.
    const subida = Math.min(Math.max((COMPAS + PREVIA + 2.5 - falta) / 2.5, 0), 1);
    const ritmo = 1 + (ACELERE - 1) * subida;
    // De a escalones: cambiar la velocidad en cada tic ensucia el audio.
    if (Math.abs(ritmo - ensayo.playbackRate) > 0.01 || subida === 1) ensayo.playbackRate = ritmo;

    if (falta > COMPAS + PREVIA) return;
    if (!vivoSonando) {
      vivoSonando = true;
      vivo.volume = 0;
      reproducir(vivo);
    }
    if (falta > COMPAS) {
      // Todavía mudo: corrige el desfase entre los dos videos.
      const desfase = golpeVivo - falta - vivo.currentTime;
      vivo.playbackRate = Math.min(Math.max(1 + desfase * 4, 0.5), 2);
      return;
    }
    vivo.playbackRate = 1;

    const avance = Math.min(1, 1 - falta / COMPAS);
    const pulso = avance * 4;
    ensayo.style.opacity = Math.max(0, 1 - pulso * 3);
    vivo.style.opacity = sinParpadeo ? avance : PARPADEO.findLast(([p]) => p <= pulso)[1];
    ensayo.volume = Math.cos((avance * Math.PI) / 2);
    vivo.volume = Math.sin((avance * Math.PI) / 2);
    if (avance === 1) pasarAlVivo();
  }

  function pasarAlVivo() {
    enVivo = true;
    ensayo.pause();
    popup.classList.add("en-vivo");
    reproducir(vivo);
  }

  function mover(segundos) {
    if (!enVivo) return;
    if (!girando) {
      girando = true;
      aguja = seguido = vivo.currentTime;
      velocidad = 0;
      vivo.pause();
      popup.classList.add("girando");
    }
    objetivo = Math.min(Math.max(segundos, 0), vivo.duration - 0.1);
    clearTimeout(soltarId);
    if (!agarrado) soltarId = setTimeout(soltar, 250);
  }

  function soltar() {
    girando = false;
    vivo.currentTime = objetivo;
    popup.classList.remove("girando");
    reproducir(vivo);
  }

  function sonarScratch() {
    if (!cancion || audio.state !== "running") return;
    proximo = Math.max(proximo, audio.currentTime + 0.01);
    while (proximo < audio.currentTime + 0.06) {
      const paso = (objetivo - seguido) / 3;
      seguido += paso;
      const nueva = Math.min(Math.max((paso / 0.02) * TONO, -VELOCIDAD_MAX), VELOCIDAD_MAX);
      const pedazo = audio.createBuffer(1, Math.round(audio.sampleRate * 0.02), audio.sampleRate);
      aguja = rascar(cancion.getChannelData(0), cancion.sampleRate, aguja, velocidad, nueva,
        pedazo.getChannelData(0), audio.sampleRate);
      velocidad = nueva;
      const fuente = audio.createBufferSource();
      fuente.buffer = pedazo;
      fuente.connect(filtro);
      fuente.start(proximo);
      proximo += pedazo.duration;
    }
  }

  function tic() {
    if (!enVivo) fusionar();
    if (girando) {
      sonarScratch();
      if (!vivo.seeking) vivo.currentTime = objetivo;
    }
    if (enVivo) barra.value = girando ? objetivo : vivo.currentTime;
  }

  popup.addEventListener("shown.bs.modal", () => {
    ensayo.currentTime = inicioEnsayo;
    vivo.currentTime = inicioVivo;
    cargarCancion().catch((e) => console.warn("Sin sonido de scratch:", e));
    reproducir(ensayo);
    // No es requestAnimationFrame: si se traban los cuadros, el sonido no se corta.
    relojId = setInterval(tic, 20);
  });

  popup.addEventListener("hide.bs.modal", () => {
    clearInterval(relojId);
    clearTimeout(soltarId);
    enVivo = girando = agarrado = false;
    ensayo.pause();
    vivo.pause();
    audio?.close();
  });

  boton.addEventListener("click", () => {
    boton.hidden = true;
    audio.resume();
    if (!enVivo) {
      // Safari pide un clic por cada video: este también habilita el vivo.
      vivo.load();
      vivo.currentTime = inicioVivo;
    }
    reproducir(enVivo ? vivo : ensayo);
  });

  vivo.addEventListener("pointerdown", (e) => {
    if (!enVivo || e.button !== 0) return;
    agarrado = true;
    ultimoX = e.clientX;
    vivo.setPointerCapture(e.pointerId);
  });
  vivo.addEventListener("lostpointercapture", () => {
    agarrado = false;
    if (girando) soltar();
  });
  vivo.addEventListener("pointermove", (e) => {
    const dx = e.clientX - ultimoX;
    if (!agarrado || Math.abs(dx) < 3) return;
    ultimoX = e.clientX;
    mover((girando ? objetivo : vivo.currentTime) + (dx / vivo.clientWidth) * SEGUNDOS_POR_ANCHO);
  });
  barra.addEventListener("input", () => mover(Number(barra.value)));
})();
