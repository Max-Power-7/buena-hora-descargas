/**
 * Piezas de HTML que comparten la página y el script que la construye: así una consecuencia se dibuja igual
 * en el HTML inicial (hecho por `scripts/construir.mjs`) que cuando la aguja del reloj la cambia en vivo.
 *
 * No usa el DOM: solo arma textos, para poder ejecutarse también en Node.
 */

/** Escapa un texto para ponerlo dentro de HTML. */
export function escapar(texto) {
    return String(texto).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/** «07:30», en formato de 24 horas, para un minuto del día. */
export function hora(minuto) {
    const m = ((minuto % 1440) + 1440) % 1440;
    return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

/**
 * Una consecuencia tal como la muestra la app: cuándo se nota, qué tan firme es la evidencia, el texto y
 * los enlaces a sus fuentes. [demo] es el contenido de `datos/demo.json`.
 */
export function htmlConsecuencia(consecuencia, demo) {
    const plazo = demo.plazos[consecuencia.plazo];
    const fuentes = consecuencia.fuentes.map((id) => {
        const f = demo.fuentes[id];
        return `<li><a href="${escapar(f.enlace)}" target="_blank" rel="noopener noreferrer" title="${escapar(f.titulo)}">${escapar(f.cita)} · ${escapar(f.tipo)}</a></li>`;
    });
    return [
        `<li class="consecuencia" data-plazo="${consecuencia.plazo}">`,
        `<p class="consecuencia__sellos">`,
        `<span class="sello sello--plazo">${escapar(plazo.nombre)} · ${escapar(plazo.cuando)}</span>`,
        `<span class="sello sello--${consecuencia.firmeza}">${escapar(demo.firmezas[consecuencia.firmeza])}</span>`,
        `</p>`,
        `<p class="consecuencia__texto">${escapar(consecuencia.texto)}</p>`,
        fuentes.length ? `<ul class="consecuencia__fuentes">${fuentes.join("")}</ul>` : "",
        `</li>`,
    ].join("");
}

/** Lista de consecuencias, en el orden en que la app las muestra. */
export function htmlConsecuencias(lista, demo) {
    return `<ul class="consecuencias">${lista.map((c) => htmlConsecuencia(c, demo)).join("")}</ul>`;
}
