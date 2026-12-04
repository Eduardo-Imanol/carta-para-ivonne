const CARTA_URL = './assets/carta.txt';
const CARTA_RESPALDO = 'Mi querida hija, Hoy, en el día de tu cumpleaños, me detengo un momento a mirar atrás y a agradecerle a Dios por el regalo más hermoso que me ha dado: tú. Quiero que sepas que, sin importar cuántos años cumplas o los caminos que decidas tomar, siempre estaré aquí. Seré tu refugio cuando lo necesites, tu porrista más fiel en tus triunfos y la primera en abrazarte si el camino se pone difícil. Te deseo un año lleno de sueños cumplidos, de risas sinceras, de valentía para alcanzar lo que deseas y de mucha paz en tu corazón. Que nunca se apague esa chispa tan hermosa que te hace ser tú misma. ¡Feliz cumpleaños, amor de mi vida! Te amo con todo mi corazón. Con todo mi amor, Tu mamá';
const CORTES = [
  'Mi querida hija,',
  'me ha dado: tú.',
  'se pone difícil.',
  'ser tú misma.',
  'todo mi corazón.',
  'Con todo mi amor,',
];

function separarParrafos(texto) {
  const limpio = texto.replace(/\s+/g, ' ').trim();
  if (!limpio) return [];
  const parrafos = [];
  let inicio = 0;
  for (const corte of CORTES) {
    const indice = limpio.indexOf(corte, inicio);
    if (indice < 0) continue;
    const fin = indice + corte.length;
    parrafos.push(limpio.slice(inicio, fin).trim());
    inicio = fin;
  }
  if (inicio < limpio.length) parrafos.push(limpio.slice(inicio).trim());
  return parrafos;
}

export function crearFinalLetterStage() {
  const cuerpo = document.querySelector('#carta-cuerpo');
  let preparado = false;

  async function preparar() {
    if (preparado || !cuerpo) return;
    preparado = true;
    let texto = CARTA_RESPALDO;
    try {
      const respuesta = await fetch(CARTA_URL, { cache: 'force-cache' });
      if (!respuesta.ok) throw new Error(`No se pudo leer ${CARTA_URL}: ${respuesta.status}`);
      texto = (await respuesta.text()).trim() || CARTA_RESPALDO;
    } catch (error) {
      console.error('No se pudo cargar la carta:', error);
    }
    cuerpo.replaceChildren(...separarParrafos(texto).map((contenido) => {
      const parrafo = document.createElement('p');
      parrafo.textContent = contenido;
      return parrafo;
    }));
  }

  function reiniciar() {
    cuerpo?.replaceChildren();
    preparado = false;
  }

  return { preparar, reiniciar };
}
