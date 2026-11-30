const CARTA_URL = './assets/carta.txt';
const CARTA_RESPALDO = 'Hoy es un día muy especial porque celebro el momento en que mi vida cambió para siempre: el día en que llegaste a este mundo para llenarlo de luz, risas y un amor que no conocía. Verte crecer y convertirte en la persona maravillosa que eres hoy es mi mayor orgullo. A través de los años, he visto cómo aprendes, cómo tropiezas y cómo te levantas con una fuerza que siempre me sorprende y me llena de admiración. En este nuevo año de vida que hoy comienzas, deseo de corazón que la vida te devuelva toda la alegría que tú regalas a los demás. Sigue persiguiendo tus sueños con valentía, confiando en quién eres y sabiendo que, sin importar cuánto crezcas o a dónde te lleven tus pasos, aquí estaré siempre: para aplaudir tus triunfos, para abrazarte en los días grises y para amarte incondicionalmente en cada etapa del camino. Que este cumpleaños esté lleno de momentos felices, sonrisas sinceras y la certeza de que eres una mujer extraordinaria. ¡Feliz cumpleaños, mi hija! Te amo con todo mi corazón. Con amor, mamá · para siempre, tu hogar';
const CORTES = [
  'un amor que no conocía.',
  'mi mayor orgullo.',
  'me llena de admiración.',
  'que tú regalas a los demás.',
  'en cada etapa del camino.',
  'una mujer extraordinaria.',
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
