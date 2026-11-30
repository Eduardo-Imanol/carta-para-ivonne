# AGENTS.md — Tiempo de Recuerdos

Carta digital interactiva de cumpleaños, de mamá para su hija. Proyecto estático en GitHub para Netlify.

## Identidad y entrega

- Destinataria: **Ivonne, con i latina**. Nunca Yvonne, nunca Valentina.
- Ivonne ya es una señora grande: todos los textos hablan a una **hija adulta**, nunca a una niña.
- Entrega: **lunes 30 de noviembre de 2026**.
- Estado registrado: 29 nov 2026, 21:12. Eduardo resolvió las dudas y autorizó crear el ODD. Quedan 2 dudas pequeñas que no bloquean empezar.

## Método de trabajo

- Trabajar **pantalla por pantalla**. Terminar una pantalla y verificar que se vea bien antes de pasar a la siguiente.
- **Prioridad móvil, no escritorio**: diseñar y revisar primero a 360 px de ancho, sin scroll horizontal. El regalo y sus animaciones ocupan aproximadamente las 3/4 partes del área útil; si se ven grandes, alejar cámara o reducir escala, nunca agrandar pensando en pantallas anchas. Las animaciones se escalan junto con el regalo y quedan siempre por detrás del título y del botón, con bokeh sutil para no tapar las letras. Limitar `devicePixelRatio` a 1.5 en móvil (2 en escritorio) y cargar el pastel solo al llegar a su pantalla.
- Orden: Pantalla 1 (regalo) → Pantalla 2 (recuerdos) → Pantalla 3 (pastel) → Pantalla 4 (carta).
- Empezar por el esqueleto del repo + Pantalla 1 directamente con Three.js y el GLB del regalo. No hacer primero una versión solo con imagen para tirarla después: la imagen es únicamente respaldo si el `.glb` falla.

## Reglas de contenido

- Las fechas y fotos de los ejemplos **no son reales**. No usar `12 Marzo 1998`, `Verano 2000`, `Sept 2004`, `Junio 2016` ni `Octubre 2024` como datos reales.
- La cliente **no tiene fotos desde pequeña**. La Pantalla 2 no es una línea de tiempo de bebé a hoy: al hacer scroll pasan imágenes seleccionadas de momentos especiales ya de grandes, juntas. Sin fechas y sin texto por foto.
- Texto superior propuesto para la Pantalla 2 (a afinar): "Toda mi vida, desde que llegaste, se ha vuelto algo especial, con momentos importantes juntas".
- Cierre propuesto para la Pantalla 2 (a afinar): "Atesoro todos los momentos especiales que hemos pasado juntas, te aprecio y te quiero mucho, hija".
- La carta final es de madre a hija adulta. Firma: "con amor, mamá · para siempre, tu hogar". El borrador de la carta fue referenciado por Eduardo pero **no llegó incluido en el contexto**: pedirlo antes de redactar la Pantalla 4.

## Paleta exacta (no mezclar con otros proyectos)

No inventar otros tonos. Usar siempre estos valores:

| Nombre | Variable CSS | Valor |
| --- | --- | --- |
| Champán cálido | `--champagne` | `#F9EEDD` |
| Champán medio | `--champagne-medio` | `#F3D9B8` |
| Melocotón | `--peach` | `#EFB98A` |
| Melocotón claro | `--peach-claro` | `#E8C4A8` |
| Lavanda clara | `--lavender` | `#CBB3D1` |
| Lavanda oscura | `--lavender-oscuro` | `#A98FB8` |
| Rosa dorado | `--rose-gold` | `#D9A08C` |
| Rosa dorado oscuro | `--rose-gold-oscuro` | `#B76E79` |
| Dorado chispas/texto | `--dorado` | `#C9A227` |
| Dorado claro | `--dorado-claro` | `#E8C87A` |
| Texto principal | `--texto` | `#8A6D3B` |
| Texto de la carta | `--texto-carta` | `#5C4033` |

El fondo **nunca** es un color plano: siempre degradado + bokeh dorado y rosa.

Pantallas 1, 2 y 4 (copiar tal cual):

```css
background: linear-gradient(180deg,
  #F9EEDD 0%,
  #F3D9B8 28%,
  #EFB98A 48%,
  #E8C4A8 62%,
  #CBB3D1 82%,
  #A98FB8 100%);
```

Pantalla 3 (pastel, más oscura y rosada abajo):

```css
background: linear-gradient(180deg,
  #F3D9B8 0%,
  #E8C4A8 40%,
  #CBB3D1 75%,
  #8E7BA8 100%);
```

Pantalla 4: mismo degradado de la Pantalla 1 con tarjeta de vidrio esmerilado `rgba(255, 248, 240, 0.85)` encima.

Viewport móvil, sin scroll horizontal a 360 px.

## Spec textual de Eduardo (copiado tal cual, sin parafrasear)

> La pantalla inicia con una caja de regalo cerrada o un cofre brillante que vibra suavemente. Al tocarlo, explota en confeti o partículas de luz y despliega una línea del tiempo vertical con fotos desde que era bebé hasta hoy, acompañada de la canción favorita de su mamá o de ella.
>
> El toque especial ("Efecto Wow"): Al final de la página aparece un pastel virtual con velas encendidas. La página le pide que sople hacia el micrófono del celular (usando la Web Audio API para detectar el ruido del aire) o que toque cada vela para apagarla. Al apagarse todas, cae una lluvia de estrellas con la carta final de su mamá.

Nota: el primer párrafo quedó **superado** por los cambios del 29 nov 21:11 (no hay línea de tiempo de bebé a hoy). Se conserva como registro de la spec original.

## Cambios confirmados el 29 nov 2026 (21:11)

- Nombre: Ivonne, con i latina.
- Fechas y fotos de ejemplo, no reales.
- Pantalla 2 cambiada: sin fotos de pequeña, sin línea de tiempo, sin fechas ni textos por foto.
- Animaciones: el regalo de la imagen de referencia no está animado; hay que animarlo con chispas doradas, estelas de luz en espiral, confeti dorado, bokeh y destellos de estrella alrededor.
- El pastel de la imagen no está animado ni brillante: animarlo y darle brillo con iluminación de Three.js.
- La animación principal del pastel es el apagado de las velas **una por una**, con humo y chispa al apagarse, usando Three.js y los modelos GLB (opinión correcta de Eduardo).
- Modelos 3D ya listos en `.glb`, limpios en Blender (10 MB y 15 MB). Queda pendiente anotar cuál es regalo y cuál pastel. No regenerarlos ni intentar bajarlos más por ahora.
- Riesgo de peso en móvil: cargar el regalo primero, el pastel solo al llegar a su pantalla (carga perezosa), siempre con imagen de respaldo.
- Música: todavía no hay canción. Usar archivo placeholder, sin elegir nada con copyright hasta confirmación.

## Referencias visuales

- Pantalla 1: "Tienes un recuerdo especial"; caja de satén champán con moño dorado y pliegues en diamante; partículas y confeti dorado; botón "Toca para abrir".
- Pantalla 2: título "Tiempo de Recuerdos"; imágenes de momentos especiales juntas, ya de grandes, al hacer scroll.
- Pantalla 3: pastel blanco con rosas rosas y láminas doradas, 7 velas doradas encendidas; texto "Sopla las velas o tócalas".
- Pantalla 4: tarjeta de vidrio esmerilado, "Para mi hija, en tu cumpleaños", carta de mamá y firma indicada arriba.

## Técnica

- Three.js r186; usar la skill local `.opencode/skills/threejs/SKILL.md` para cargar los GLB, iluminación PBR, raycasting, resize, color correcto y disposal.
- Web Audio API para detectar el soplido por micrófono, con fallback de toque vela por vela.
- Fondo transparente en el renderer para que se vea el degradado CSS; bokeh/confeti en canvas o Three.js.
- `index.html`, `style.css`, `main.js`, `assets/regalo.glb`, `assets/pastel.glb`, `netlify.toml`.

## Microtareas, en orden

- [x] Estructura del proyecto: `index.html`, `style.css`, `main.js`, carpeta `assets/` con `regalo.glb` y `pastel.glb`, y `netlify.toml`.
- [x] Variables CSS con los colores exactos de la sección Paleta.
- [x] Fondo con el degradado exacto de la sección Paleta; viewport móvil sin scroll horizontal a 360 px.
- [x] Cargar regalo GLB en Three.js con luz cálida y fondo transparente, ocupando ~3/4 del área útil y con DPR limitado en móvil. Respaldo: `assets/regalo-fallback.svg`. Escena identificada como `regalo 2`.
- [ ] Vibración + tap + explosión de confeti/partículas + transición.
- [x] Chispas y estelas alrededor del regalo, escaladas con él y por detrás del texto.
- [ ] Pantalla 2: galería por scroll con fotos ya de grandes, sin fechas ni textos por foto.
- [ ] Pastel GLB en Three.js + brillo + velas apagándose una por una.
- [ ] Soplar velas con micrófono (Web Audio API) + tocar cada vela.
- [ ] Carta final + lluvia de estrellas.
- [ ] Música placeholder.

## Estado real del repo al crear estas reglas

Existen los seis archivos. Paleta y degradado correctos en `style.css`. Pantalla 1 implementada: regalo 2 con GLB, chispas, espiral, confeti, bokeh, tap, explosión y transición a una Pantalla 2 mínima (solo título). Falta la vibración, la galería real de recuerdos, el pastel, el micrófono, la carta y la música.

## Dudas pequeñas pendientes (no bloquean)

1. Confirmar cuál de los dos GLB (10 MB / 15 MB) es el regalo y cuál el pastel.
2. Confirmar canción definitiva; mientras tanto, placeholder sin copyright.
