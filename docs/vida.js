/**
 * Movimiento de la página. Es adorno: con «reducir movimiento» este archivo no hace nada y la página se lee
 * igual. Todo lo que funciona (el reloj, las pestañas, la descarga) está en landing.js.
 *
 * La idea sale de la app: la página es un día. Arriba amanece y, a medida que se baja, el sol cruza el
 * cielo, atardece y se hace de noche; cada sección tiene su hora (`data-hora`). La barra muestra por qué
 * hora va el recorrido y lo que la app diría a esa hora: es la app funcionando mientras se lee.
 *
 * Partes:
 * 1. El cielo que avanza con el recorrido (colores, sol, luna, estrellas y tema de día o de noche).
 * 2. La hora de la página en la barra.
 * 3. Lo que aparece al llegar: tarjetas, pasos y la línea del tiempo que se va trazando.
 * 4. Detalles: el título que amanece, el teléfono que se inclina con el cursor, una estrella fugaz al tocar
 *    el cielo de noche y el avión que cruza al poner el modo avión.
 */
import demo from "./demo.js";
import { hora } from "./piezas.js";

const raiz = document.documentElement;
const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Hora desde la que la página pasa al tema de noche. */
const ANOCHECE = 19.9;

/**
 * Colores del cielo a lo largo del día: hora, color de arriba, color del horizonte y color de los cerros.
 * Entre dos horas se mezclan. Del atardecer a la noche el cambio es brusco a propósito (de 19:36 a 20:12):
 * ahí cambia también el color de las letras, y conviene que el fondo pase rápido por los tonos intermedios.
 */
const CIELOS = [
    [5.5, "#a9d3e6", "#fbd9a0", "#7fb3cc"],
    [6.5, "#bfe3f2", "#fce8c4", "#8fc3da"],
    [9, "#aedcf0", "#eaf5fa", "#8cc4dc"],
    [13, "#9ad3ec", "#f3f8fb", "#86c0da"],
    [16, "#b3dcee", "#fbefd6", "#8fbfd3"],
    [18.75, "#f9e6c3", "#f8d2b0", "#b08d72"],
    [19.6, "#f3cf9c", "#eeb086", "#9c7560"],
    [20.2, "#1d3350", "#34425c", "#0f1d2c"],
    [21.5, "#0f1c2c", "#1b2f47", "#0d1b2a"],
    [23.5, "#0a121c", "#14202e", "#0a141f"],
];

/**
 * Camino del sol: hora, posición horizontal y vertical (en porcentaje de la ventana). Sube por el margen
 * derecho en la mañana, cruza por arriba antes del mediodía y baja por el margen izquierdo en la tarde: así
 * acompaña sin quedar detrás de los títulos ni confundirse con el sol que se arrastra en el reloj.
 */
const CAMINO_DEL_SOL = [
    [5.5, 94, 90],
    [7.5, 93, 58],
    [9, 93, 24],
    [11, 50, 9],
    [13, 7, 20],
    [16, 6, 48],
    [18.75, 6, 74],
    [19.75, 6, 94],
];

const limitar = (valor, minimo = 0, maximo = 1) => Math.min(maximo, Math.max(minimo, valor));
const mezclar = (a, b, t) => a + (b - a) * t;

/** Mezcla dos colores «#rrggbb». */
function mezclarColor(desde, hasta, t) {
    const canal = (color, i) => parseInt(color.slice(1 + i * 2, 3 + i * 2), 16);
    return `rgb(${[0, 1, 2].map((i) => Math.round(mezclar(canal(desde, i), canal(hasta, i), t))).join(" ")})`;
}

/** Posición del sol a una hora: interpola entre los dos puntos del camino que la rodean. */
function enElCamino(h) {
    const i = Math.max(
        1,
        CAMINO_DEL_SOL.findIndex(([hora]) => hora >= h)
    );
    const [desde, hasta] =
        h >= CAMINO_DEL_SOL.at(-1)[0] ? CAMINO_DEL_SOL.slice(-2) : CAMINO_DEL_SOL.slice(i - 1, i + 1);
    const t = limitar((h - desde[0]) / (hasta[0] - desde[0]));
    // Suavizado: el sol no cambia de rumbo en seco al pasar por cada punto.
    const s = t * t * (3 - 2 * t);
    return [mezclar(desde[1], hasta[1], s), mezclar(desde[2], hasta[2], s)];
}

/* ───────── 1 y 2. El cielo y la hora de la página ───────── */

/**
 * Hace avanzar el día con el recorrido.
 *
 * 1. Calcula la hora de la página: cada sección con `data-hora` vale esa hora cuando su centro pasa por el
 *    centro de la ventana; entre dos secciones se interpola.
 * 2. Con esa hora pinta el cielo, mueve el sol y la luna, enciende las estrellas y elige el tema.
 * 3. Escribe la hora en la barra, con lo que la app diría a esa hora en un día bien llevado (`demo.recorrido`).
 *
 * Si la persona fijó el cielo de día o de noche con el botón de la barra, el paso 2 se salta (los colores
 * vuelven a ser los de la hoja de estilos), pero la hora de la barra sigue avanzando.
 */
function montarCielo() {
    const secciones = [...document.querySelectorAll("[data-hora]")];
    if (!secciones.length) return;
    const sol = document.querySelector("#sol");
    const luna = document.querySelector("#luna");
    const ficha = document.querySelector("#hora-pagina");
    const color = document.querySelector('meta[name="theme-color"]');
    let modo = raiz.dataset.cielo ?? "recorrido";
    let pendiente = false;

    /** Hora de la página según la posición del recorrido. */
    function horaDeLaPagina() {
        const medio = scrollY + innerHeight / 2;
        const puntos = secciones.map((s) => {
            const caja = s.getBoundingClientRect();
            return [caja.top + scrollY + caja.height / 2, Number(s.dataset.hora)];
        });
        // Arriba del todo es la hora de la portada y abajo del todo, la de la última sección.
        if (scrollY <= 0 || medio <= puntos[0][0]) return puntos[0][1];
        if (scrollY + innerHeight >= document.body.scrollHeight - 2) return puntos.at(-1)[1];
        for (let i = 1; i < puntos.length; i++) {
            if (medio <= puntos[i][0]) {
                const t = (medio - puntos[i - 1][0]) / (puntos[i][0] - puntos[i - 1][0]);
                return mezclar(puntos[i - 1][1], puntos[i][1], t);
            }
        }
        return puntos.at(-1)[1];
    }

    /** Pinta el cielo de una hora (con decimales) del día. */
    function pintarCielo(h) {
        const i = Math.max(
            1,
            CIELOS.findIndex(([desde]) => desde >= h)
        );
        const [desde, hasta] = h >= CIELOS.at(-1)[0] ? [CIELOS.at(-2), CIELOS.at(-1)] : [CIELOS[i - 1], CIELOS[i]];
        const t = limitar((h - desde[0]) / (hasta[0] - desde[0]));
        raiz.style.setProperty("--cielo-alto", mezclarColor(desde[1], hasta[1], t));
        raiz.style.setProperty("--cielo-bajo", mezclarColor(desde[2], hasta[2], t));
        raiz.style.setProperty("--cerros", mezclarColor(desde[3], hasta[3], t));

        // El sol sigue su camino por los márgenes y se pone detrás de los cerros a las 19:45.
        const [centro, y] = enElCamino(h);
        // En pantallas angostas no hay márgenes libres: el sol asoma a medias por el borde.
        const x = innerWidth < 860 ? 50 + (centro - 50) * 1.17 : centro;
        sol.style.setProperty("--x", x.toFixed(2));
        sol.style.setProperty("--y", y.toFixed(2));
        raiz.style.setProperty("--sol-visible", limitar((19.7 - h) / 0.5).toFixed(2));

        // La luna sube por el borde derecho, lejos de los títulos, mientras avanza la noche.
        const noche = limitar((h - 19.9) / 3.6);
        luna.style.setProperty("--x", mezclar(86, 93, noche).toFixed(2));
        luna.style.setProperty("--y", mezclar(40, 15, noche).toFixed(2));
        raiz.style.setProperty("--luna-visible", limitar((h - 20) / 0.6).toFixed(2));
        raiz.style.setProperty("--estrellas", limitar((h - 19.9) / 1.2).toFixed(2));
        raiz.style.setProperty("--nubes", mezclar(0.75, 0.06, limitar((h - 19) / 1.4)).toFixed(2));

        const tema = h >= ANOCHECE ? "noche" : "dia";
        if (raiz.dataset.tema !== tema) raiz.dataset.tema = tema;
    }

    /** Devuelve el cielo a los colores fijos de la hoja de estilos. */
    function soltarCielo() {
        for (const p of ["--cielo-alto", "--cielo-bajo", "--cerros", "--sol-visible", "--luna-visible"]) {
            raiz.style.removeProperty(p);
        }
        raiz.style.removeProperty("--estrellas");
        raiz.style.removeProperty("--nubes");
        for (const astro of [sol, luna]) {
            astro.style.removeProperty("--x");
            astro.style.removeProperty("--y");
        }
    }

    /** Un cuadro: recalcula la hora y pinta lo que depende de ella. */
    function cuadro() {
        pendiente = false;
        const h = horaDeLaPagina();
        if (modo === "recorrido") pintarCielo(h);
        color?.setAttribute("content", getComputedStyle(raiz).getPropertyValue("--cielo-alto").trim());

        const minuto = (Math.round((h * 60) / demo.paso) * demo.paso) % 1440;
        const [nivel, titulo] = demo.recorrido[minuto / demo.paso];
        ficha.dataset.nivel = nivel;
        document.querySelector("#hora-pagina-hora").textContent = hora(minuto);
        document.querySelector("#hora-pagina-texto").textContent = titulo;
    }

    /** Pide un cuadro para el próximo pintado; varios avisos seguidos valen por uno. */
    const avisar = () => {
        if (pendiente) return;
        pendiente = true;
        requestAnimationFrame(cuadro);
    };

    document.addEventListener("bh:cielo", (evento) => {
        modo = evento.detail.modo;
        if (modo !== "recorrido") soltarCielo();
        avisar();
    });
    addEventListener("scroll", avisar, { passive: true });
    addEventListener("resize", avisar);
    // Las imágenes cambian el alto de la página al cargar: se recalcula cuando terminan.
    addEventListener("load", avisar);
    ficha.hidden = false;
    cuadro();
}

/** Reparte las estrellas del cielo de noche. Siempre caen en el mismo lugar: no usa el azar. */
function sembrarEstrellas() {
    const cielo = document.querySelector("#estrellas");
    if (!cielo) return;
    let semilla = 7;
    const siguiente = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 70; i++) {
        const estrella = document.createElement("span");
        estrella.className = i % 9 === 0 ? "estrella estrella--grande" : "estrella";
        estrella.style.left = `${(siguiente() * 100).toFixed(2)}%`;
        estrella.style.top = `${(siguiente() * 72).toFixed(2)}%`;
        estrella.style.setProperty("--orden", String(i));
        cielo.append(estrella);
    }
}

/* ───────── 3. Lo que aparece al llegar ───────── */

/** Las piezas con `data-aparece` suben al entrar en la ventana, una detrás de otra dentro de su grupo. */
function montarApariciones() {
    const piezas = [...document.querySelectorAll("[data-aparece]")];
    for (const pieza of piezas) {
        const hermanas = [...pieza.parentElement.children].filter((h) => h.hasAttribute("data-aparece"));
        pieza.style.setProperty("--orden", String(hermanas.indexOf(pieza)));
    }
    const vigia = new IntersectionObserver(
        (entradas) => {
            for (const entrada of entradas) {
                if (!entrada.isIntersecting) continue;
                entrada.target.classList.add("visto");
                vigia.unobserve(entrada.target);
            }
        },
        { rootMargin: "0px 0px -12% 0px" }
    );
    for (const pieza of piezas) vigia.observe(pieza);

    // Cada relojito de «Así funciona» apunta a su hora: mañana, mediodía y noche.
    for (const reloj of document.querySelectorAll("[data-aguja]")) {
        reloj.style.setProperty("--arco", `${((Number(reloj.dataset.aguja) - 12) / 24) * 360}deg`);
    }
}

/** La línea del tiempo de «La evidencia» se traza a medida que la sección cruza la ventana. */
function montarLinea() {
    const linea = document.querySelector("#linea");
    const avance = document.querySelector("#linea-avance");
    if (!linea || !avance) return;
    const trazar = () => {
        const caja = linea.getBoundingClientRect();
        avance.style.setProperty("--avance", limitar((innerHeight * 0.75 - caja.top) / caja.height).toFixed(3));
    };
    addEventListener("scroll", trazar, { passive: true });
    addEventListener("resize", trazar);
    trazar();
}

/* ───────── 4. Detalles ───────── */

/** Parte el título en palabras para que suban una detrás de otra, como el sol. */
function amanecerTitulo() {
    const titulo = document.querySelector("#titulo");
    if (!titulo) return;
    const palabras = titulo.textContent.trim().split(/\s+/);
    titulo.setAttribute("aria-label", palabras.join(" "));
    titulo.replaceChildren(
        ...palabras.flatMap((palabra, i) => {
            const trozo = document.createElement("span");
            trozo.className = "palabra";
            trozo.setAttribute("aria-hidden", "true");
            trozo.style.setProperty("--orden", String(i));
            trozo.textContent = palabra;
            return i ? [" ", trozo] : [trozo];
        })
    );
}

/** El teléfono de la portada se inclina hacia donde está el cursor. */
function inclinarTelefono() {
    const telefono = document.querySelector("#telefono-portada");
    const portada = telefono?.closest(".portada");
    if (!portada || !matchMedia("(hover: hover)").matches) return;
    portada.addEventListener("pointermove", (evento) => {
        const caja = portada.getBoundingClientRect();
        const x = (evento.clientX - caja.left) / caja.width - 0.5;
        const y = (evento.clientY - caja.top) / caja.height - 0.5;
        telefono.style.setProperty("--ry", `${(x * 18 - 4).toFixed(2)}deg`);
        telefono.style.setProperty("--rx", `${(-y * 12 + 2).toFixed(2)}deg`);
    });
    portada.addEventListener("pointerleave", () => {
        telefono.style.removeProperty("--rx");
        telefono.style.removeProperty("--ry");
    });
}

/** De noche, tocar una parte vacía de la página lanza una estrella fugaz desde ahí. */
function montarFugaces() {
    const cielo = document.querySelector(".cielo");
    document.addEventListener("click", (evento) => {
        if (raiz.dataset.tema !== "noche") return;
        if (evento.target.closest("a, button, input, label, summary, svg, details, .telefono")) return;
        const fugaz = document.createElement("span");
        fugaz.className = "fugaz";
        fugaz.style.left = `${evento.clientX}px`;
        fugaz.style.top = `${evento.clientY}px`;
        fugaz.addEventListener("animationend", () => fugaz.remove());
        cielo.append(fugaz);
    });
}

/** Al poner el modo avión, un avión cruza el cielo. */
function montarAvion() {
    const cielo = document.querySelector(".cielo");
    document.addEventListener("bh:avion", (evento) => {
        if (!evento.detail.encendido) return;
        const avion = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        avion.setAttribute("viewBox", "0 0 24 24");
        avion.setAttribute("class", "avioncito");
        const trazo = document.createElementNS("http://www.w3.org/2000/svg", "path");
        trazo.setAttribute(
            "d",
            "M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z"
        );
        avion.append(trazo);
        avion.addEventListener("animationend", () => avion.remove());
        cielo.append(avion);
    });
}

if (!quieto) {
    raiz.classList.add("con-vida");
    sembrarEstrellas();
    amanecerTitulo();
    montarApariciones();
    montarLinea();
    montarCielo();
    inclinarTelefono();
    montarFugaces();
    montarAvion();
}
