export const ESTADOS_INSUMOS = ["Pendiente", "Aprobado", "Rechazado", "Comprado"];
export const TAMANO_PAGINA = 20;
// Habilitación temporal: desarrollo local o compilación explícita --mode testing.
// Producción se habilitará después de migrar autenticación y permisos.
export const insumosHabilitados = Boolean(import.meta.env?.DEV || import.meta.env?.MODE === "testing");

export const limpiarNombre = (valor) => String(valor ?? "").trim().replace(/\s+/g, " ");
export const normalizarInsumo = (valor) => limpiarNombre(valor)
  .normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export const puedeUsarInsumos = (usuario) => ["Admin", "Operario"].includes(usuario?.rol);
export const puedeEditarSolicitud = (solicitud, usuario) => puedeUsarInsumos(usuario)
  && solicitud.estado === "Pendiente"
  && String(solicitud.solicitante_id) === String(usuario.id);

export function validarSolicitud(datos) {
  const nombre = limpiarNombre(datos.nombre);
  const unidad = limpiarNombre(datos.unidad);
  const cantidad = Number(String(datos.cantidad).replace(",", "."));
  const observaciones = String(datos.observaciones ?? "").trim();
  if (!nombre || nombre.length > 120) throw new Error("Ingresá un insumo de hasta 120 caracteres.");
  if (!/^\d+(?:[.,]\d{1,3})?$/.test(String(datos.cantidad)) || !Number.isFinite(cantidad) || cantidad <= 0 || cantidad > 999999999.999) {
    throw new Error("Ingresá una cantidad mayor que cero, con hasta tres decimales.");
  }
  if (!unidad || unidad.length > 40) throw new Error("Ingresá una unidad de hasta 40 caracteres.");
  if (observaciones.length > 1000) throw new Error("Las observaciones admiten hasta 1000 caracteres.");
  return { nombre, cantidad, unidad, observaciones };
}

export const formatearFechaInsumo = (valor) => valor
  ? new Date(valor).toLocaleString("es-AR", {
    timeZone: "America/Argentina/Buenos_Aires", dateStyle: "short", timeStyle: "short",
  }) : "—";

export function limiteFechaHasta(fecha) {
  const [anio, mes, dia] = fecha.split("-").map(Number);
  const siguiente = new Date(Date.UTC(anio, mes - 1, dia + 1)).toISOString().slice(0, 10);
  return `${siguiente}T00:00:00-03:00`;
}

export const escaparBusqueda = (valor) => valor.replace(/[\\%_]/g, "\\$&");
