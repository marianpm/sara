import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "../../../shared/lib/supabaseClient";
import { registrarLog } from "../../../shared/services/logsEventos";
import { escaparBusqueda, limiteFechaHasta, normalizarInsumo, puedeUsarInsumos, TAMANO_PAGINA, validarSolicitud } from "./insumosUtils";

function errorInsumos(error) {
  if (["42P01", "42883", "PGRST202", "PGRST205"].includes(error?.code)) {
    return new Error("La sección de Insumos todavía no está habilitada en este entorno.");
  }
  return new Error(error?.message || "No se pudo completar la operación. Intentá nuevamente.");
}

export async function buscarInsumos(texto) {
  const consulta = normalizarInsumo(texto);
  if (!consulta) return [];
  const { data, error } = await supabase.from("planta_insumos_catalogo")
    .select("id,nombre").ilike("nombre_busqueda", `%${escaparBusqueda(consulta)}%`)
    .order("nombre").limit(8);
  if (error) throw errorInsumos(error);
  return data || [];
}

export function useInsumosSupabase({ usuarioActual, vista, filtros, pagina }) {
  const [solicitudes, setSolicitudes] = useState([]);
  const [total, setTotal] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);
  const consultaRef = useRef(0);
  const guardandoRef = useRef(false);
  const puedeAcceder = puedeUsarInsumos(usuarioActual);
  const enabled = puedeAcceder && vista !== "nueva";
  const usuarioId = usuarioActual?.id;
  const { texto, solicitante, estado, desde, hasta } = filtros;

  const recargar = useCallback(async () => {
    if (!enabled) return;
    const consulta = ++consultaRef.current;
    setCargando(true);
    setError("");
    try {
      let query = supabase.from("planta_insumos_solicitudes").select("*", { count: "exact" })
        .in("estado", vista === "solicitudes" ? ["Pendiente", "Aprobado"] : ["Rechazado", "Comprado"]);
      if (estado) query = query.eq("estado", estado);
      if (texto.trim()) query = query.ilike("insumo_busqueda", `%${escaparBusqueda(normalizarInsumo(texto))}%`);
      if (solicitante.trim()) query = query.ilike("solicitante_nombre", `%${escaparBusqueda(solicitante.trim())}%`);
      if (desde) query = query.gte("created_at", `${desde}T00:00:00-03:00`);
      if (hasta) query = query.lt("created_at", limiteFechaHasta(hasta));
      const { data, count, error: fallo } = await query.order("created_at", { ascending: false })
        .order("id", { ascending: false }).range(pagina * TAMANO_PAGINA, (pagina + 1) * TAMANO_PAGINA - 1);
      if (fallo) throw fallo;
      if (consulta !== consultaRef.current) return;
      setSolicitudes(data || []);
      setTotal(count || 0);
    } catch (fallo) {
      if (consulta === consultaRef.current) setError(errorInsumos(fallo).message);
    } finally {
      if (consulta === consultaRef.current) setCargando(false);
    }
  }, [enabled, vista, texto, solicitante, estado, desde, hasta, pagina]);

  useEffect(() => {
    recargar();
    // Al regresar a la ventana, consultar cambios realizados por otros usuarios.
    if (enabled) window.addEventListener("focus", recargar);
    return () => {
      consultaRef.current += 1;
      window.removeEventListener("focus", recargar);
    };
  }, [recargar, enabled]);

  const ejecutar = async (nombre, argumentos) => {
    if (!puedeAcceder || usuarioId == null) throw new Error("Iniciá sesión con un usuario habilitado.");
    if (guardandoRef.current) throw new Error("Esperá a que termine la operación actual.");
    guardandoRef.current = true;
    setGuardando(true);
    try {
      const { data, error: fallo } = await supabase.rpc(nombre, { p_usuario_id: String(usuarioId), ...argumentos });
      if (fallo) throw errorInsumos(fallo);
      return data;
    } finally {
      guardandoRef.current = false;
      setGuardando(false);
    }
  };

  const guardar = async (datos, solicitudId = null) => {
    const validado = validarSolicitud(datos);
    const solicitud = await ejecutar("planta_insumos_guardar", {
      p_nombre: validado.nombre, p_cantidad: validado.cantidad, p_unidad: validado.unidad,
      p_observaciones: validado.observaciones, p_solicitud_id: solicitudId,
    });
    registrarLog(usuarioActual,
      `Insumos: solicitud ${solicitudId ? "editada" : "creada"} (ID ${solicitud.id}): ${solicitud.insumo_nombre}, ${Number(solicitud.cantidad).toLocaleString("es-AR", { maximumFractionDigits: 3 })} ${solicitud.unidad}. Estado: ${solicitud.estado}${!solicitudId && solicitud.estado === "Aprobado" ? " (aprobación automática de Admin)" : ""}.`);
    return solicitud;
  };

  const cambiarEstado = async (solicitud, nuevoEstado) => {
    if (usuarioActual?.rol !== "Admin") throw new Error("Solo Admin puede cambiar el estado.");
    const actualizada = await ejecutar("planta_insumos_cambiar_estado", {
      p_solicitud_id: solicitud.id, p_estado_esperado: solicitud.estado, p_nuevo_estado: nuevoEstado,
    });
    registrarLog(usuarioActual,
      `Insumos: solicitud (ID ${actualizada.id}): ${actualizada.insumo_nombre}. Estado: ${solicitud.estado} → ${actualizada.estado}.`);
    return actualizada;
  };

  return { solicitudes, total, cargando, error, guardando, recargar, guardar, cambiarEstado };
}
