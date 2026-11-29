import test from "node:test";
import assert from "node:assert/strict";
import { formatearKg, formatearKgPromedio, formatearPesoEnEdicion } from "./formatoPeso.js";

test("los pesos y promedios usan coma, miles y dos decimales", () => {
  for (const [valor, esperado] of [[12.5, "12,50"], ["12.50", "12,50"], [0, "0,00"], [1234.56, "1.234,56"], [1.236, "1,24"]]) {
    assert.equal(formatearKg(valor), esperado + " kg");
    assert.equal(formatearKgPromedio(valor), esperado + " kg/pieza");
  }
});

test("un peso ausente o invalido no se muestra como cero", () => {
  for (const valor of [null, undefined, "", "  ", NaN, Infinity, "abc"]) {
    assert.equal(formatearKg(valor), "-");
    assert.equal(formatearKgPromedio(valor), "-");
  }
});

test("la edicion conserva el separador final, los ceros y el vacio", () => {
  for (const [valor, esperado] of [["", ""], [null, ""], [undefined, ""], ["12.", "12,"], ["12.50", "12,50"], [".5", ",5"], ["0.", "0,"], ["12,50", "12,50"], [1234.5, "1234,5"]]) {
    assert.equal(formatearPesoEnEdicion(valor), esperado);
  }
});
