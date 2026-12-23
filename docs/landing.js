/**
 * Lo que funciona en la página (sin adornos; el movimiento está en vida.js):
 * 1. El reloj: elegir un día de ejemplo, mover la aguja y preguntar «¿y si como a esta hora?».
 * 2. Las pestañas de edades de «La familia».
 * 3. El interruptor de modo avión de «Sin internet».
 * 4. Copiar la huella del APK.
 * 5. El botón que fija el cielo de día o de noche.
 *
 * Las respuestas del reloj no se calculan aquí: vienen de `demo.js`, donde está lo que respondió el motor
 * de la app para cada 10 minutos de tres días de ejemplo (ver `tool/landing_test.dart`).
 */
import demo from "./demo.js";
import { escapar, hora, htmlConsecuencias } from "./piezas.js";
import { crearReloj } from "./reloj.js";

const $ = (selector) => document.querySelector(selector);
const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Dibujo de cada nivel: visto (bien), reloj (atención) y signo de admiración (alerta). */
const ICONOS = {
    bien: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-1.4 14.2-4.1-4.1 1.6-1.6 2.5 2.5 5.5-5.5 1.6 1.6z",
    atencion:
        "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 2.6a7.4 7.4 0 1 1 0 14.8 7.4 7.4 0 0 1 0-14.8zM11 7v5.6l4 2.4 1-1.7-3-1.8V7z",
    alerta: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-1.2 5h2.4v7h-2.4zm1.2 8.6a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3z",
};

/* ───────── 1. El reloj ───────── */

/**
 * Conecta el reloj con las respuestas del motor.
 *
 * Estado: el día de ejemplo elegido, el minuto de la aguja y la comida por la que se pregunta (o ninguna).
 * Cada cambio vuelve a pintar: arriba, lo que la app diría de esa hora («¿es buena hora?»); abajo, si se
 * eligió una comida, su veredicto con las consecuencias y las fuentes de la regla que se incumple.
 */
function montarReloj() {
    const svg = $("#reloj-svg");
    if (!svg) return;
    const esfera = $("#reloj-esfera");
    const panel = $("#veredicto");
    const botones = [...document.querySelectorAll("#comidas [data-comida]")];
    const atajos = [...document.querySelectorAll("#atajos [data-comida]")];

    // El veredicto va en dos partes: la caja se anuncia a los lectores de pantalla cada vez que cambia; la
    // regla con sus consecuencias, que es larga, no.
    const caja = document.createElement("div");
    caja.setAttribute("aria-live", "polite");
    caja.setAttribute("aria-atomic", "true");
    const regla = document.createElement("div");
    panel.append(caja, regla);

    let horario = demo.horarios[0];
    let comida = "almuerzo";
    let pintado = "";
    let reglaPintada = "";

    /** Pinta el veredicto de la comida elegida para el minuto actual. */
    function pintarVeredicto(indice) {
        if (!comida) {
            caja.replaceChildren();
            regla.replaceChildren();
            reglaPintada = "";
            return;
        }
        const [nivel, titulo, detalle, ...reglas] = horario.comer[comida][indice];
        caja.innerHTML = `
            <div class="veredicto__caja" data-nivel="${nivel}">
                <svg class="veredicto__icono" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONOS[nivel]}" /></svg>
                <p class="veredicto__titulo">${escapar(titulo)}</p>
                <p class="veredicto__detalle">${escapar(detalle)}</p>
            </div>`;

        // La regla solo se vuelve a dibujar cuando cambia: al arrastrar, casi siempre es la misma.
        const clave = `${comida}|${reglas.join()}`;
        if (clave === reglaPintada) return;
        reglaPintada = clave;
        regla.innerHTML = reglas.length
            ? reglas
                  .map((id) => demo.reglas[id])
                  .map(
                      (r) => `
                        <h3 class="veredicto__regla">${escapar(r.titulo)}</h3>
                        <p class="veredicto__que">${escapar(r.queEs)}</p>
                        <p class="consejo">${escapar(r.consejo)}</p>
                        <h4 class="veredicto__costumbre">Si se vuelve costumbre</h4>
                        ${htmlConsecuencias(r.adultos, demo)}`
                  )
                  .join("")
            : `<p class="veredicto__beneficio">${escapar(demo.beneficios[comida])}</p>`;
    }

    /** Pinta todo lo que depende de la hora; no hace nada si nada cambió. */
    function pintar(minuto) {
        const clave = `${horario.id}|${minuto}|${comida}`;
        if (clave === pintado) return;
        pintado = clave;
        const indice = minuto / demo.paso;
        const [nivel, titulo, detalle] = horario.ahora[indice];
        $("#reloj-hora").textContent = hora(minuto);
        const respuesta = $("#reloj-respuesta");
        respuesta.textContent = titulo;
        respuesta.dataset.nivel = nivel;
        $("#reloj-detalle").textContent = detalle;
        reloj.describir(`${hora(minuto)}. ${titulo}. ${detalle}`);
        pintarVeredicto(indice);
    }

    const reloj = crearReloj(svg, {
        paso: demo.paso,
        conMovimiento: !quieto,
        alCambiar: pintar,
        alTocar: () => esfera.classList.add("tocado"),
    });

    /** Marca la comida elegida en los botones y vuelve a pintar. */
    function elegirComida(nueva) {
        comida = nueva;
        for (const b of botones) b.setAttribute("aria-pressed", String(b.dataset.comida === comida));
        pintar(reloj.minuto);
    }

    /** Cambia de día de ejemplo: los atajos pasan a las horas de ese día y el reloj gira hasta su horario. */
    function elegirHorario(id, animar) {
        horario = demo.horarios.find((h) => h.id === id) ?? demo.horarios[0];
        const verbos = { desayuno: "desayunar", almuerzo: "almorzar", cena: "cenar" };
        for (const a of atajos) {
            a.dataset.minuto = String((horario.despertar + Number(a.dataset.despierto)) % 1440);
            a.textContent = `${verbos[a.dataset.comida]} a las ${hora(Number(a.dataset.minuto))}`;
        }
        reloj.ponerHorario(horario, animar);
    }

    // Los nombres de los días de ejemplo salen de los datos, por si cambian en la app.
    for (const opcion of document.querySelectorAll("#ejemplos input")) {
        const ejemplo = demo.horarios.find((h) => h.id === opcion.value);
        if (ejemplo) opcion.nextElementSibling.textContent = ejemplo.nombre;
        opcion.addEventListener("change", () => {
            // Se conserva el momento del día de la persona: la aguja se corre lo mismo que su despertar.
            const corrimiento = (demo.horarios.find((h) => h.id === opcion.value)?.despertar ?? 0) - horario.despertar;
            const destino = reloj.minuto + corrimiento;
            elegirHorario(opcion.value, true);
            reloj.ponerMinuto(destino, { animar: true });
        });
    }
    for (const b of botones) {
        b.addEventListener("click", () => elegirComida(b.dataset.comida === comida ? null : b.dataset.comida));
    }
    for (const a of atajos) {
        a.addEventListener("click", () => {
            esfera.classList.add("tocado");
            elegirComida(a.dataset.comida);
            reloj.ponerMinuto(Number(a.dataset.minuto), { animar: true });
        });
    }
    $("#atajos").hidden = false;

    // Estado inicial: el día que despierta a las 7:00, a las 13:10 y preguntando por el almuerzo.
    const marcado = document.querySelector("#ejemplos input:checked")?.value ?? horario.id;
    elegirHorario(marcado, false);
    reloj.ponerMinuto(horario.despertar + 370);
    elegirComida(comida);
}

/* ───────── 2. Pestañas de edades ───────── */

/** Muestra un solo panel de edad a la vez; las flechas pasan de una pestaña a otra. */
function montarEdades() {
    const pestanas = [...document.querySelectorAll("#edades [role=tab]")];
    if (!pestanas.length) return;

    const elegir = (elegida, enfocar = false) => {
        for (const p of pestanas) {
            const activa = p === elegida;
            p.setAttribute("aria-selected", String(activa));
            p.tabIndex = activa ? 0 : -1;
            document.getElementById(p.getAttribute("aria-controls")).hidden = !activa;
        }
        if (enfocar) elegida.focus();
    };
    pestanas.forEach((p, i) => {
        p.addEventListener("click", () => elegir(p));
        p.addEventListener("keydown", (evento) => {
            const salto = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[evento.key];
            if (!salto) return;
            evento.preventDefault();
            elegir(pestanas[(i + salto + pestanas.length) % pestanas.length], true);
        });
    });
    elegir(pestanas[0]);
}

/* ───────── 3. Modo avión ───────── */

/** El interruptor apaga la señal del teléfono de muestra; la app sigue igual, porque nunca usó la red. */
function montarAvion() {
    const interruptor = $("#modo-avion");
    if (!interruptor) return;
    interruptor.addEventListener("click", () => {
        const encendido = interruptor.getAttribute("aria-checked") !== "true";
        interruptor.setAttribute("aria-checked", String(encendido));
        $("#telefono-noche").classList.toggle("en-avion", encendido);
        $("#modo-avion-texto").textContent = encendido
            ? "Nada cambió: la app nunca usó la red."
            : "Con internet o sin él, la app hace lo mismo.";
        document.dispatchEvent(new CustomEvent("bh:avion", { detail: { encendido } }));
    });
}

/* ───────── 4. Copiar la huella ───────── */

function montarHuella() {
    const boton = $("#copiar-sha");
    if (!boton || !navigator.clipboard) return;
    boton.hidden = false;
    boton.addEventListener("click", async () => {
        await navigator.clipboard.writeText($("#sha").textContent.trim());
        boton.textContent = "Copiada";
        setTimeout(() => (boton.textContent = "Copiar"), 1800);
    });
}

/* ───────── 5. El cielo: sigue el recorrido, de día o de noche ───────── */

/**
 * El botón de la barra recorre los modos del cielo y guarda la elección. Con «reducir movimiento» el cielo
 * no sigue el recorrido, así que solo quedan de día y de noche. vida.js escucha `bh:cielo`.
 */
function montarCielo() {
    const boton = $("#boton-cielo");
    if (!boton) return;
    const raiz = document.documentElement;
    const nombres = { recorrido: "Cielo: sigue el recorrido", dia: "Cielo: de día", noche: "Cielo: de noche" };
    const modos = quieto ? ["dia", "noche"] : ["recorrido", "dia", "noche"];

    let modo = raiz.dataset.cielo;
    if (!modos.includes(modo)) modo = raiz.dataset.tema === "noche" ? "noche" : "dia";

    const aplicar = () => {
        boton.textContent = nombres[modo];
        raiz.dataset.cielo = modo;
        if (modo !== "recorrido") raiz.dataset.tema = modo;
        document.dispatchEvent(new CustomEvent("bh:cielo", { detail: { modo } }));
    };
    boton.addEventListener("click", () => {
        modo = modos[(modos.indexOf(modo) + 1) % modos.length];
        try {
            localStorage.setItem("bh:cielo", modo);
        } catch {
            // Sin almacenamiento (modo privado estricto): la elección vale solo para esta visita.
        }
        aplicar();
    });
    boton.hidden = false;
    aplicar();
}

montarReloj();
montarEdades();
montarAvion();
montarHuella();
montarCielo();
