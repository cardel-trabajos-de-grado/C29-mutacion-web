import { OPERADORES, EXPERIMENTALES } from "./operadores.js";
import { RETOS } from "./retos.js";
import { resumir, porcentaje } from "./puntaje.js";

const ESPERA = 20_000; // milisegundos sin respuesta antes de reiniciar Python
const NOMBRES = { muerto: "Detectado", vivo: "Sobrevive", tiempo: "Tiempo agotado", incompetente: "Incompetente", equivalente: "Equivalente" };
const $ = (id) => document.getElementById(id);
const crear = (etiqueta, clase, ...hijos) => {
  const e = document.createElement(etiqueta);
  if (clase) e.className = clase;
  e.append(...hijos);
  return e;
};
const boton = (texto, alPulsar) => {
  const b = crear("button", "", texto);
  b.onclick = alPulsar;
  return b;
};

let reto = RETOS[0], modulo = reto.modulo, corrida = null, filtro = "todos", turno = 0;

// ------------------------------------------------------------ Python en segundo plano
let trabajador, pendiente, listo, siguiente = 0;

function arrancar() {
  trabajador?.terminate();
  pendiente?.rechazar(new Error("detenido"));
  pendiente = null;
  trabajador = new Worker(new URL("./trabajador.js", import.meta.url), { type: "module" });
  listo = new Promise((ok, mal) => {
    trabajador.onerror = () => mal(new Error("No se pudo cargar Python. Revisa la conexión y recarga la página."));
    trabajador.onmessage = ({ data }) => {
      if (data.tipo === "listo") ok();
      else if (data.tipo === "error") mal(new Error("No se pudo cargar Python: " + data.detalle));
      else if (pendiente?.id === data.id) {
        const p = pendiente;
        pendiente = null;
        clearTimeout(p.reloj);
        data.error ? p.rechazar(new Error(data.error)) : p.resolver(data.valor);
      }
    };
  });
  listo.catch(() => {});
  return listo;
}

async function pedir(mensaje) {
  await listo;
  return new Promise((resolver, rechazar) => {
    const id = ++siguiente;
    const reloj = setTimeout(() => {
      pendiente = null;
      arrancar();
      rechazar(new Error("sin respuesta"));
    }, ESPERA);
    pendiente = { id, reloj, resolver, rechazar: (e) => { clearTimeout(reloj); rechazar(e); } };
    trabajador.postMessage({ ...mensaje, id });
  });
}

// -------------------------------------------------------------------------- corrida
function avisar(texto, mal = false) {
  $("estado").textContent = texto;
  $("estado").classList.toggle("mal", mal);
}

function explicarFalla(b) {
  if (b.motivo === "sintaxis") return `Hay un error de sintaxis en ${b.donde === "programa" ? "el programa" : "las pruebas"}, línea ${b.linea}: ${b.detalle}.`;
  if (b.motivo === "sin_pruebas") return "No se encontró ninguna prueba. Escribe una clase que herede de unittest.TestCase, con métodos que empiecen por test.";
  if (b.motivo === "pasos") return "El programa original no termina con estas pruebas. Revisa los ciclos.";
  return "Las pruebas tienen que pasar en el programa original antes de crear mutantes.\n" + b.fallas.map((f) => `${f.prueba}: ${f.detalle}`).join("\n");
}

async function correr() {
  const operadores = [...document.querySelectorAll("#operadores input:checked")].map((x) => x.value);
  if (!operadores.length) return avisar("Marca al menos un operador en la lista del final.", true);
  const mio = ++turno, pruebas = $("pruebas").value, fuente = $("fuente").value;
  ocupar(true);
  $("resultados").hidden = true;
  avisar("Corriendo las pruebas en el programa original…");
  try {
    const base = await pedir({ tipo: "analizar", nombre: modulo, fuente, pruebas, operadores });
    if (!base.ok) return avisar(explicarFalla(base), true);
    if (!base.mutantes.length) return avisar("Los operadores marcados no encuentran nada que cambiar en este programa.", true);
    corrida = { base, fuente, predecir: $("predecir").checked, aciertos: 0, jugados: 0, completa: false };
    filtro = "todos";
    $("resultados").hidden = false;
    $("lista").replaceChildren();
    for (const [i, m] of base.mutantes.entries()) {
      avisar(`Probando el mutante ${i + 1} de ${base.mutantes.length}…`);
      try {
        Object.assign(m, await pedir({ tipo: "probar", nombre: modulo, mutante: { operador: m.operador, linea: m.linea, fuente: m.fuente }, pruebas, pasos: base.pasos }));
      } catch (e) {
        if (e.message !== "sin respuesta") throw e;
        Object.assign(m, { estado: "tiempo", prueba: "", detalle: "" });
      }
      m.tapado = corrida.predecir;
      m.numero = i + 1;
      m.nodo = crear("li");
      $("lista").append(m.nodo);
      pintarMutante(m);
      pintarResumen();
    }
    corrida.completa = true;
    pintarResumen();
    const sobran = base.generados - base.mutantes.length;
    avisar(`Listo: ${base.mutantes.length} mutantes contra ${base.pruebas} ${base.pruebas === 1 ? "prueba" : "pruebas"}.` + (sobran > 0 ? ` Quedaron ${sobran} sin probar. Marca menos operadores para llegar a ellos.` : ""));
  } catch (e) {
    if (mio !== turno) return;
    avisar(e.message === "detenido" ? "Corrida detenida." : e.message === "sin respuesta" ? "El programa original no respondió en 20 segundos. Revisa los ciclos y los cálculos muy grandes." : e.message, e.message !== "detenido");
  } finally {
    if (mio === turno) ocupar(false);
  }
}

function ocupar(si) {
  $("correr").disabled = si;
  $("correr").textContent = si ? "Corriendo…" : "Crear mutantes y probar";
  $("detener").hidden = !si;
}

// ------------------------------------------------------------------------ resultados
function pintarMutante(m) {
  const op = OPERADORES[m.operador];
  const estado = m.equivalente ? "equivalente" : m.estado;
  const viejas = corrida.fuente.split("\n"), nuevas = m.fuente.split("\n");
  let a = 0, z = 0;
  while (a < viejas.length && a < nuevas.length && viejas[a] === nuevas[a]) a++;
  while (z < viejas.length - a && z < nuevas.length - a && viejas.at(-1 - z) === nuevas.at(-1 - z)) z++;
  const cambio = crear("div", "cambio",
    ...viejas.slice(a, viejas.length - z).map((t) => crear("div", "q", "- " + t)),
    ...nuevas.slice(a, nuevas.length - z).map((t) => crear("div", "p", "+ " + t)));
  cambio.tabIndex = 0;
  cambio.setAttribute("role", "group");
  cambio.setAttribute("aria-label", "Cambio del mutante " + m.numero);
  const etiqueta = m.tapado ? crear("span", "e-espera", "¿Qué va a pasar?") : crear("span", "e-" + estado, NOMBRES[estado]);
  m.nodo.replaceChildren(crear("div", "cab", etiqueta, crear("span", "", `Mutante ${m.numero}, línea ${m.linea}. ${op.nombre} (${m.operador})`)), cambio);
  if (m.tapado) {
    m.nodo.append(crear("div", "acciones", boton("Una prueba falla", () => predecir(m, true)), boton("Todas pasan", () => predecir(m, false))));
  } else {
    if (m.acierto !== undefined) m.nodo.append(crear("p", "", m.acierto ? "Acertaste." : "Tu predicción fue la contraria."));
    if (m.prueba) m.nodo.append(crear("p", "", `${m.estado === "muerto" ? "Lo detectó" : "Se detuvo en"} ${m.prueba}: ${m.detalle}`));
    if (m.estado === "vivo") {
      const cubierta = corrida.base.cubiertas.includes(m.linea) || !corrida.base.ejecutables.includes(m.linea);
      if (!m.equivalente) m.nodo.append(crear("p", "", cubierta ? op.pista : `Ninguna prueba ejecuta la línea ${m.linea}. Escribe una que llegue hasta ahí.`));
      m.nodo.append(crear("div", "acciones", boton(m.equivalente ? "Quitar la marca de equivalente" : "Es equivalente", () => {
        m.equivalente = !m.equivalente;
        pintarMutante(m);
        pintarResumen();
        m.nodo.querySelector("button").focus();
      })));
    }
  }
  m.nodo.hidden = filtro !== "todos" && (m.tapado || estado !== filtro);
}

function predecir(m, muere) {
  m.tapado = false;
  m.acierto = muere === (m.estado !== "vivo");
  corrida.jugados++;
  corrida.aciertos += m.acierto;
  pintarMutante(m);
  pintarResumen();
  const proximo = corrida.base.mutantes.find((x) => x.tapado && x.nodo);
  (proximo?.nodo.querySelector("button") ?? $("descargar")).focus();
}

function pintarResumen() {
  const { base } = corrida;
  const vistos = base.mutantes.filter((m) => m.estado && !m.tapado);
  const r = resumir(vistos), cob = porcentaje(base.cubiertas.length, base.ejecutables.length);
  $("v-cob").textContent = cob + " %";
  $("b-cob").style.width = cob + "%";
  $("d-cob").textContent = `Las pruebas ejecutan ${base.cubiertas.length} de ${base.ejecutables.length} líneas.`;
  $("v-pun").textContent = r.puntaje === null ? "Sin dato" : r.puntaje + " %";
  $("b-pun").style.width = (r.puntaje ?? 0) + "%";
  $("d-pun").textContent = `Las pruebas detectan ${r.detectados} de ${r.total} mutantes.`;
  $("lectura").textContent = leer(r, cob, base.mutantes.some((m) => m.tapado));
  const cuentas = { todos: base.mutantes.filter((m) => m.estado).length, vivo: r.vivo, muerto: r.muerto, tiempo: r.tiempo, incompetente: r.incompetente, equivalente: r.equivalente };
  $("filtros").replaceChildren(...Object.entries(cuentas).filter(([k, n]) => k === "todos" || n || k === filtro).map(([k, n]) => {
    const b = boton(`${NOMBRES[k] ?? "Todos"} (${n})`, () => {
      filtro = k;
      base.mutantes.filter((m) => m.nodo).forEach(pintarMutante);
      pintarResumen();
      $("filtros").querySelector("[aria-pressed=true]").focus();
    });
    b.setAttribute("aria-pressed", k === filtro);
    return b;
  }));
}

function leer(r, cob, faltan) {
  if (!corrida.completa) return "La corrida sigue. Los mutantes aparecen a medida que se prueban.";
  if (faltan) return `Predice cada mutante: ¿falla alguna prueba, o todas pasan?${corrida.jugados ? ` Llevas ${corrida.aciertos} de ${corrida.jugados}.` : ""}`;
  const juego = corrida.jugados ? `Acertaste ${corrida.aciertos} de ${corrida.jugados} predicciones. ` : "";
  if (r.puntaje === null) return juego + "No quedó ningún mutante que cuente para el puntaje.";
  if (!r.vivo) return juego + "Tus pruebas detectan todos los mutantes que cuentan." + (r.equivalente ? " Los que marcaste como equivalentes quedaron fuera: comprueba que ninguna entrada los distingue." : "");
  if (cob === 100) return juego + `Las pruebas ejecutan todas las líneas y ${r.vivo === 1 ? "un mutante sobrevive" : r.vivo + " mutantes sobreviven"}. Esas líneas se ejecutan, y falta comprobar mejor su resultado.`;
  return juego + `${r.vivo === 1 ? "Un mutante sobrevive" : r.vivo + " mutantes sobreviven"}. Empieza por los que están en líneas que ninguna prueba ejecuta.`;
}

function descargar() {
  const { base } = corrida, r = resumir(base.mutantes);
  const texto = [`Programa: ${modulo}.py`, `Pruebas: ${base.pruebas}`, `Cobertura: ${base.cubiertas.length} de ${base.ejecutables.length} líneas`,
    `Puntaje de mutación: ${r.puntaje ?? "sin dato"} % (${r.detectados} de ${r.total})`, "",
    ...base.mutantes.filter((m) => m.estado).map((m) => `#${m.numero} ${m.operador} línea ${m.linea}: ${NOMBRES[m.equivalente ? "equivalente" : m.estado]}${m.prueba ? ` (${m.prueba}: ${m.detalle})` : ""}\n${[...m.nodo.querySelectorAll(".cambio div")].map((d) => "    " + d.textContent).join("\n")}`)].join("\n");
  const a = crear("a");
  a.href = URL.createObjectURL(new Blob([texto + "\n"], { type: "text/plain" }));
  a.download = `mutantes-${modulo}.txt`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// --------------------------------------------------------------------------- editores
function numerar(area) {
  const n = area.parentElement.querySelector(".numeros");
  n.textContent = area.value.split("\n").map((_, i) => i + 1).join("\n");
  n.scrollTop = area.scrollTop;
}

for (const area of [$("fuente"), $("pruebas")]) {
  area.oninput = () => numerar(area);
  area.onscroll = () => { area.parentElement.querySelector(".numeros").scrollTop = area.scrollTop; };
}

for (const id of ["fuente", "pruebas"]) {
  $("abrir-" + id).onchange = async ({ target }) => {
    const [archivo] = target.files;
    if (!archivo) return;
    const nombre = archivo.name.replace(/\.py$/i, "");
    if (id === "fuente" && !/^[A-Za-z_]\w*$/.test(nombre)) {
      avisar("El nombre del archivo solo puede tener letras, números y guion bajo, para que las pruebas lo puedan importar.", true);
    } else {
      $(id).value = await archivo.text();
      numerar($(id));
      if (id === "fuente") nombrar(nombre);
      $("meta").textContent = `Las pruebas deben importar el programa con: from ${modulo} import …`;
      document.querySelectorAll("#retos button").forEach((b) => b.setAttribute("aria-pressed", "false"));
    }
    target.value = "";
  };
}

function nombrar(nombre) {
  modulo = nombre;
  $("archivo").textContent = nombre + ".py";
}

function cargar(r) {
  reto = r;
  if (!$("detener").hidden) detener();
  nombrar(r.modulo);
  $("fuente").value = r.fuente;
  $("pruebas").value = r.pruebas;
  numerar($("fuente"));
  numerar($("pruebas"));
  $("meta").textContent = r.meta;
  $("resultados").hidden = true;
  avisar("");
  document.querySelectorAll("#retos button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.id === r.id));
}

function detener() {
  arrancar();
  ocupar(false);
}

$("retos").append(...RETOS.map((r) => {
  const b = boton(r.titulo, () => cargar(r));
  b.dataset.id = r.id;
  return b;
}));
$("operadores").append(...Object.entries(OPERADORES).map(([sigla, o]) => {
  const caja = crear("input");
  caja.type = "checkbox";
  caja.value = sigla;
  caja.checked = !EXPERIMENTALES.includes(sigla);
  return crear("label", "op", caja, crear("span", "", crear("b", "", `${sigla}. ${o.nombre}`), crear("small", "", o.hace + (EXPERIMENTALES.includes(sigla) ? " Experimental." : "")), crear("code", "", o.antes), crear("code", "", o.despues || "(sin esa línea)")));
}));
document.querySelectorAll("[data-ops]").forEach((b) => {
  b.onclick = () => document.querySelectorAll("#operadores input").forEach((c) => {
    c.checked = b.dataset.ops === "todos" || (b.dataset.ops === "defecto" && !EXPERIMENTALES.includes(c.value));
  });
});
$("correr").onclick = correr;
$("detener").onclick = detener;
$("restaurar").onclick = () => cargar(reto);
$("descargar").onclick = descargar;

cargar(reto);
arrancar().then(() => ocupar(false), (e) => {
  $("correr").textContent = "Python no cargó";
  avisar(e.message, true);
});
