/**
 * Fija el cielo antes de que la página se pinte, para que no parpadee al cargar.
 *
 * La página guarda en `bh:cielo` lo que eligió la persona: «recorrido» (el cielo avanza de la mañana a la
 * noche a medida que se baja), «dia» o «noche». Con «reducir movimiento» el cielo no sigue el recorrido:
 * se usa el tema del sistema. Es un script clásico (no un módulo) porque tiene que correr antes del primer
 * pintado.
 */
(function () {
    var raiz = document.documentElement;
    var modo = "recorrido";
    try {
        modo = localStorage.getItem("bh:cielo") || "recorrido";
    } catch (error) {
        // Sin almacenamiento disponible: se usa el modo por defecto.
    }
    var quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
    var oscuro = matchMedia("(prefers-color-scheme: dark)").matches;
    raiz.dataset.cielo = modo;
    if (modo === "noche" || (modo === "recorrido" && quieto && oscuro)) raiz.dataset.tema = "noche";
})();
