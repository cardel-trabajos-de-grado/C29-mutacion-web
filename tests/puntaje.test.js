import test from "node:test";
import assert from "node:assert/strict";
import { resumir } from "../sitio/puntaje.js";

test("el tiempo agotado cuenta como detectado y el incompetente no cuenta", () => {
  const r = resumir([{ estado: "muerto" }, { estado: "tiempo" }, { estado: "vivo" }, { estado: "incompetente" }]);
  assert.equal(r.puntaje, 67);
  assert.equal(r.total, 3);
});
test("marcar un equivalente lo saca del total", () => {
  assert.equal(resumir([{ estado: "muerto" }, { estado: "vivo", equivalente: true }]).puntaje, 100);
});
test("sin mutantes no hay puntaje", () => assert.equal(resumir([]).puntaje, null));
