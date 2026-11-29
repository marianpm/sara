const formatoPeso = new Intl.NumberFormat("es-AR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const formatearPesoConUnidad = (valor, unidad) => {
  if (valor == null || String(valor).trim() === "") return "-";

  const numero = Number(valor);
  if (!Number.isFinite(numero)) return "-";

  return formatoPeso.format(numero) + " " + unidad;
};

export const formatearKg = (valor) => formatearPesoConUnidad(valor, "kg");

export const formatearKgPromedio = (valor) =>
  formatearPesoConUnidad(valor, "kg/pieza");

// Conserva los decimales y el separador final mientras se edita, sin agrupar miles.
// El estado mantiene el punto decimal para los calculos y el guardado.
export const formatearPesoEnEdicion = (valor) =>
  String(valor ?? "").replace(".", ",");
