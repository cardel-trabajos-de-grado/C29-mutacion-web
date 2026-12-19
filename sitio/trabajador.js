// Python corre aquí, aparte de la página, para poder detenerlo si una prueba no termina.
import { loadPyodide } from "./pyodide/pyodide.mjs";

const listo = (async () => {
  const [py, fuente] = await Promise.all([
    loadPyodide({ indexURL: new URL("./pyodide/", import.meta.url).href }),
    fetch(new URL("./mutacion.py", import.meta.url)).then((r) => r.text()),
  ]);
  py.FS.writeFile("/home/pyodide/mutacion.py", fuente);
  py.runPython(`
import json, mutacion
def analizar(nombre, fuente, pruebas, operadores):
    base = mutacion.probar_original(nombre, fuente, pruebas)
    if base["ok"]:
        todos = mutacion.generar(fuente, json.loads(operadores))
        base["generados"] = len(todos)
        base["mutantes"] = [vars(m) for m in todos[:mutacion.MAX_MUTANTES]]
    return json.dumps(base)
def probar(nombre, mutante, pruebas, pasos):
    m = mutacion.Mutante(**json.loads(mutante))
    return json.dumps(mutacion.probar_mutante(nombre, m, pruebas, pasos))
`);
  postMessage({ tipo: "listo" });
  return py;
})();
listo.catch((e) => postMessage({ tipo: "error", detalle: String(e.message || e) }));

onmessage = async ({ data }) => {
  const py = await listo;
  try {
    const llamar = (f, ...a) => JSON.parse(py.globals.get(f)(...a));
    const valor = data.tipo === "analizar"
      ? llamar("analizar", data.nombre, data.fuente, data.pruebas, JSON.stringify(data.operadores))
      : llamar("probar", data.nombre, JSON.stringify(data.mutante), data.pruebas, data.pasos);
    postMessage({ tipo: "respuesta", id: data.id, valor });
  } catch (e) {
    postMessage({ tipo: "respuesta", id: data.id, error: String(e.message || e).trim().split("\n").pop() });
  }
};
