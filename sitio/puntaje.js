/** Mutantes detectados sobre los que cuentan. Los incompetentes y los equivalentes no cuentan. */
export function resumir(mutantes) {
  const cuenta = { muerto: 0, vivo: 0, tiempo: 0, incompetente: 0, equivalente: 0 };
  for (const m of mutantes) if (m.estado) cuenta[m.equivalente ? "equivalente" : m.estado]++;
  const detectados = cuenta.muerto + cuenta.tiempo;
  const total = detectados + cuenta.vivo;
  return { ...cuenta, detectados, total, puntaje: total ? Math.round((100 * detectados) / total) : null };
}

export const porcentaje = (parte, todo) => (todo ? Math.round((100 * parte) / todo) : 0);
