/**
 * El reloj de 24 horas de la app, dibujado en SVG y con una perilla que se puede mover.
 *
 * Es el mismo dibujo que `lib/ui/reloj_del_dia.dart`: el mediodía arriba y la medianoche abajo; por fuera,
 * las horas de sueño (azul noche), los tramos recomendados de cada comida (celeste) y la franja final antes
 * de dormir (ámbar y terracota). La diferencia es que aquí la hora no es la del teléfono: la elige quien
 * visita la página, arrastrando el sol, tocando el aro o con las flechas del teclado.
 *
 * Este módulo solo dibuja y avisa de la hora elegida; qué responde la app a esa hora lo decide landing.js.
 */

const NS = "http://www.w3.org/2000/svg";
const DIA = 1440;
const CENTRO = 200;
const GROSOR = 34;
const RADIO = 152;

/** Lleva cualquier cantidad de minutos al rango de un día (0 a 1439). */
const enElDia = (minutos) => ((minutos % DIA) + DIA) % DIA;

/** Minutos que hay que avanzar desde [desde] para llegar a [hasta], dando la vuelta a la medianoche. */
const adelante = (desde, hasta) => enElDia(hasta - desde);

/** Ángulo, en radianes, de un minuto del día: el mediodía queda arriba y las horas avanzan como en un reloj. */
const angulo = (minuto) => ((minuto - 720) / DIA) * 2 * Math.PI - Math.PI / 2;

/** Punto del aro (o de un aro de otro radio) para un minuto del día. */
function punto(minuto, radio = RADIO) {
    const a = angulo(minuto);
    return [CENTRO + Math.cos(a) * radio, CENTRO + Math.sin(a) * radio];
}

/** Crea un elemento SVG con sus atributos. */
function crear(etiqueta, atributos = {}) {
    const nodo = document.createElementNS(NS, etiqueta);
    for (const [clave, valor] of Object.entries(atributos)) nodo.setAttribute(clave, valor);
    return nodo;
}

/** Trazo de un tramo del aro entre dos minutos del día. */
function arco(desde, hasta, clase, grosor = GROSOR) {
    const [x1, y1] = punto(desde);
    const [x2, y2] = punto(hasta);
    const largo = adelante(desde, hasta) > DIA / 2 ? 1 : 0;
    return crear("path", {
        class: clase,
        "stroke-width": grosor,
        d: `M${x1.toFixed(2)} ${y1.toFixed(2)}A${RADIO} ${RADIO} 0 ${largo} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`,
    });
}

/**
 * Monta el reloj dentro de [svg].
 *
 * @param {SVGSVGElement} svg Lienzo con `viewBox="0 0 400 400"`.
 * @param {object} opciones
 * @param {number} opciones.paso Minutos entre una posición de la aguja y la siguiente.
 * @param {(minuto: number) => void} opciones.alCambiar Se llama cada vez que cambia la hora elegida.
 * @param {() => void} [opciones.alTocar] Se llama la primera vez que alguien mueve la aguja.
 * @param {boolean} [opciones.conMovimiento] Si las transiciones (barrido de la aguja, giro del horario) se animan.
 * @returns {{ ponerHorario: Function, ponerMinuto: Function, describir: Function, minuto: number }}
 */
export function crearReloj(svg, { paso, alCambiar, alTocar = () => {}, conMovimiento = true }) {
    let horario = null;
    let minuto = 0;
    let animacion = 0;

    // 1. Partes fijas: el aro base, una rayita por hora y los números de las horas principales.
    svg.append(crear("circle", { class: "r-pista", cx: CENTRO, cy: CENTRO, r: RADIO, "stroke-width": GROSOR }));
    for (let h = 0; h < 24; h++) {
        const [x1, y1] = punto(h * 60, RADIO - GROSOR / 2 - 5);
        const [x2, y2] = punto(h * 60, RADIO - GROSOR / 2 - (h % 6 === 0 ? 14 : 9));
        svg.append(crear("line", { class: "r-tic", x1, y1, x2, y2 }));
    }
    for (const h of [0, 6, 12, 18]) {
        const [x, y] = punto(h * 60, RADIO + GROSOR / 2 + 17);
        const marca = crear("text", { class: "r-marca", x, y });
        marca.textContent = String(h);
        svg.append(marca);
    }

    // 2. Partes que cambian: los tramos del horario elegido, la aguja y la perilla.
    const grupo = crear("g", { class: "r-horario" });
    // Zona invisible sobre el aro: tocarla lleva la aguja a esa hora.
    const zona = crear("circle", {
        cx: CENTRO,
        cy: CENTRO,
        r: RADIO,
        fill: "none",
        stroke: "transparent",
        "stroke-width": GROSOR + 16,
        "pointer-events": "stroke",
    });
    const aguja = crear("line", { class: "r-aguja" });
    const perilla = crear("g", {
        class: "r-perilla",
        role: "slider",
        tabindex: "0",
        "aria-label": "Hora del día",
        "aria-valuemin": "0",
        "aria-valuemax": String(DIA - paso),
    });
    perilla.append(
        crear("circle", { class: "r-perilla__halo", r: 27 }),
        crear("circle", { class: "r-perilla__astro", r: 17 }),
        crear("circle", { class: "r-perilla__sombra", r: 12, cx: 7, cy: -5 })
    );
    perilla.style.touchAction = "none";
    svg.append(grupo, zona, aguja, perilla);

    /** Coloca la aguja y la perilla en [minuto] y avisa. */
    function fijar(nuevo) {
        minuto = enElDia(Math.round(nuevo / paso) * paso);
        const [x1, y1] = punto(minuto, RADIO - GROSOR / 2 - 16);
        const [x2, y2] = punto(minuto, RADIO + GROSOR / 2 + 5);
        for (const [clave, valor] of Object.entries({ x1, y1, x2, y2 })) aguja.setAttribute(clave, valor.toFixed(2));
        const [x, y] = punto(minuto);
        perilla.setAttribute("transform", `translate(${x.toFixed(2)} ${y.toFixed(2)})`);
        perilla.setAttribute("aria-valuenow", String(minuto));
        if (horario) {
            const despierto = adelante(horario.despertar, horario.dormir);
            perilla.classList.toggle("durmiendo", adelante(horario.despertar, minuto) >= despierto);
        }
        alCambiar(minuto);
    }

    /**
     * Lleva la aguja a [destino]. Con [animar], barre el aro por el camino más corto en vez de saltar.
     */
    function ponerMinuto(destino, { animar = false } = {}) {
        cancelAnimationFrame(animacion);
        if (!animar || !conMovimiento) return fijar(destino);
        const origen = minuto;
        let tramo = adelante(origen, enElDia(destino));
        if (tramo > DIA / 2) tramo -= DIA;
        const inicio = performance.now();
        const duracion = 500 + Math.abs(tramo) * 0.6;
        const cuadro = (ahora) => {
            const t = Math.min(1, (ahora - inicio) / duracion);
            // Arranca rápido y frena al llegar.
            fijar(origen + tramo * (1 - Math.pow(1 - t, 3)));
            if (t < 1) animacion = requestAnimationFrame(cuadro);
            else fijar(destino);
        };
        animacion = requestAnimationFrame(cuadro);
    }

    /**
     * Dibuja los tramos de [nuevo] (un horario de `demo.horarios`). Con [animar], el dibujo gira desde donde
     * estaba el horario anterior hasta su nueva posición: se ve cómo el día entero se corre con el sueño.
     */
    function ponerHorario(nuevo, animar = false) {
        const anterior = horario;
        horario = nuevo;
        grupo.replaceChildren(
            arco(nuevo.dormir, nuevo.despertar, "r-sueno"),
            arco(nuevo.justa, nuevo.dormir, "r-justa", GROSOR * 0.32),
            arco(nuevo.tarde, nuevo.dormir, "r-tarde", GROSOR * 0.32),
            ...Object.values(nuevo.tramos).map(([desde, hasta]) => arco(desde, hasta, "r-tramo"))
        );
        if (animar && conMovimiento && anterior) {
            let giro = ((anterior.despertar - nuevo.despertar) / DIA) * 360;
            if (giro > 180) giro -= 360;
            if (giro < -180) giro += 360;
            grupo.classList.remove("girando");
            grupo.style.transform = `rotate(${giro}deg)`;
            // Se fuerza un cálculo de estilos para que el giro arranque desde la posición anterior.
            grupo.getBoundingClientRect();
            grupo.classList.add("girando");
            grupo.style.transform = "rotate(0deg)";
        }
        fijar(minuto);
    }

    /** Minuto del día que corresponde a la posición del puntero. */
    function minutoDe(evento) {
        const caja = svg.getBoundingClientRect();
        const dx = evento.clientX - (caja.left + caja.width / 2);
        const dy = evento.clientY - (caja.top + caja.height / 2);
        return enElDia(((Math.atan2(dy, dx) + Math.PI / 2) / (2 * Math.PI)) * DIA + 720);
    }

    // 3. Arrastrar la perilla (ratón, dedo o lápiz).
    perilla.addEventListener("pointerdown", (evento) => {
        evento.preventDefault();
        perilla.setPointerCapture(evento.pointerId);
        svg.parentElement.classList.add("arrastrando");
        alTocar();
    });
    perilla.addEventListener("pointermove", (evento) => {
        if (perilla.hasPointerCapture(evento.pointerId)) ponerMinuto(minutoDe(evento));
    });
    const soltar = () => svg.parentElement.classList.remove("arrastrando");
    perilla.addEventListener("pointerup", soltar);
    perilla.addEventListener("pointercancel", soltar);

    // 4. Tocar el aro: la aguja barre hasta esa hora.
    zona.addEventListener("click", (evento) => {
        alTocar();
        ponerMinuto(minutoDe(evento), { animar: true });
    });

    // 5. Teclado: flechas de a un paso, AvPág y RePág de a una hora, Inicio y Fin a los extremos del día.
    perilla.addEventListener("keydown", (evento) => {
        const saltos = {
            ArrowRight: paso,
            ArrowUp: paso,
            ArrowLeft: -paso,
            ArrowDown: -paso,
            PageUp: 60,
            PageDown: -60,
        };
        if (evento.key in saltos) ponerMinuto(minuto + saltos[evento.key]);
        else if (evento.key === "Home") ponerMinuto(0);
        else if (evento.key === "End") ponerMinuto(DIA - paso);
        else return;
        evento.preventDefault();
        alTocar();
    });

    return {
        ponerHorario,
        ponerMinuto,
        /** Texto que oye quien usa lector de pantalla al mover la perilla. */
        describir: (texto) => perilla.setAttribute("aria-valuetext", texto),
        get minuto() {
            return minuto;
        },
    };
}
