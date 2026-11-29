import { useEffect, useId, useRef, useState } from "react";
import { Button } from "../../../shared/ui/button";
import { Card, CardContent } from "../../../shared/ui/card";
import { Input } from "../../../shared/ui/input";
import { buscarInsumos, useInsumosSupabase } from "./useInsumosSupabase";
import { formatearFechaInsumo, puedeEditarSolicitud, puedeUsarInsumos, TAMANO_PAGINA } from "./insumosUtils";

const FILTROS_VACIOS = { texto: "", solicitante: "", estado: "", desde: "", hasta: "" };
const FORMULARIO_VACIO = { nombre: "", cantidad: "", unidad: "unidades", observaciones: "" };
const UNIDADES = ["unidades", "litros", "kg", "pares", "cajas", "rollos", "paquetes", "metros"];
const ESTILOS_ESTADO = {
  Pendiente: "bg-amber-50 text-amber-800 border-amber-200",
  Aprobado: "bg-blue-50 text-blue-800 border-blue-200",
  Rechazado: "bg-red-50 text-red-800 border-red-200",
  Comprado: "bg-emerald-50 text-emerald-800 border-emerald-200",
};

function Estado({ valor }) {
  return <span className={`inline-flex rounded-full border px-2 py-1 text-xs font-medium ${ESTILOS_ESTADO[valor] || ""}`}>{valor}</span>;
}

function ConfirmarEstado({ confirmacion, guardando, error, onVolver, onConfirmar }) {
  const dialogo = useRef(null);
  useEffect(() => {
    const elemento = dialogo.current;
    elemento.showModal();
    return () => { if (elemento.open) elemento.close(); };
  }, []);
  return <dialog ref={dialogo} aria-labelledby="insumos-confirmacion-titulo"
    onCancel={(e) => { e.preventDefault(); if (!guardando) onVolver(); }}
    className="w-11/12 max-w-md rounded-2xl border-0 p-5 shadow-xl backdrop:bg-black/40">
    <h3 id="insumos-confirmacion-titulo" className="text-lg font-semibold">{confirmacion.estado === "Comprado" ? "Confirmar compra" : confirmacion.estado === "Aprobado" ? "Aprobar solicitud" : "Rechazar solicitud"}</h3>
    <p className="mt-2 break-words text-sm text-slate-600">{confirmacion.solicitud.insumo_nombre} — {Number(confirmacion.solicitud.cantidad).toLocaleString("es-AR", { maximumFractionDigits: 3 })} {confirmacion.solicitud.unidad}</p>
    {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
    <div className="mt-5 flex justify-end gap-2"><Button variant="outline" disabled={guardando} onClick={onVolver}>Volver</Button>
      <Button autoFocus disabled={guardando} onClick={onConfirmar}>{guardando ? "Guardando…" : "Confirmar"}</Button></div>
  </dialog>;
}

function FormularioSolicitud({ inicial, editando, guardando, esAdmin, onGuardar, onCancelar }) {
  const [datos, setDatos] = useState(inicial);
  const [unidadPersonalizada, setUnidadPersonalizada] = useState(!UNIDADES.includes(inicial.unidad));
  const [error, setError] = useState("");
  const [sugerencias, setSugerencias] = useState([]);
  const [abierto, setAbierto] = useState(false);
  const [activo, setActivo] = useState(-1);
  const [errorBusqueda, setErrorBusqueda] = useState("");
  const id = useId();
  const contenedor = useRef(null);

  useEffect(() => {
    let vigente = true;
    const timer = setTimeout(async () => {
      try {
        const resultado = await buscarInsumos(datos.nombre);
        if (vigente) { setSugerencias(resultado); setErrorBusqueda(""); setActivo(-1); }
      } catch (fallo) {
        if (vigente) { setSugerencias([]); setErrorBusqueda(fallo.message); }
      }
    }, 200);
    return () => { vigente = false; clearTimeout(timer); };
  }, [datos.nombre]);

  const elegir = (nombre) => { setDatos((prev) => ({ ...prev, nombre })); setAbierto(false); setActivo(-1); };
  const cambiar = (campo, valor) => { setDatos((prev) => ({ ...prev, [campo]: valor })); setError(""); };
  const enviar = async (evento) => {
    evento.preventDefault();
    setError("");
    try { await onGuardar(datos); } catch (fallo) { setError(fallo.message); }
  };

  return <Card><CardContent>
    <h3 className="text-lg font-semibold">{editando ? "Editar solicitud" : "Nueva solicitud"}</h3>
    <form onSubmit={enviar} className="space-y-4">
      <fieldset disabled={guardando} className="grid min-w-0 gap-4 sm:grid-cols-2">
        <div className="relative min-w-0 sm:col-span-2" ref={contenedor}
          onBlur={(evento) => { if (!contenedor.current?.contains(evento.relatedTarget)) setAbierto(false); }}>
          <label htmlFor={`${id}-nombre`} className="mb-1 block text-sm font-medium">Insumo o repuesto</label>
          <Input id={`${id}-nombre`} value={datos.nombre} maxLength={120} required autoFocus autoComplete="off"
            role="combobox" aria-autocomplete="list" aria-expanded={abierto && sugerencias.length > 0}
            aria-controls={`${id}-opciones`} aria-activedescendant={abierto && activo >= 0 ? `${id}-opcion-${activo}` : undefined}
            onFocus={() => setAbierto(true)} onChange={(e) => { cambiar("nombre", e.target.value); setAbierto(true); }}
            onKeyDown={(e) => {
              if (e.key === "Escape") { setAbierto(false); return; }
              if (!sugerencias.length) return;
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault(); setAbierto(true);
                setActivo((prev) => e.key === "ArrowDown" ? Math.min(prev + 1, sugerencias.length - 1) : Math.max(prev - 1, 0));
              }
              if (e.key === "Enter" && abierto && activo >= 0) { e.preventDefault(); elegir(sugerencias[activo].nombre); }
            }} placeholder="Por ejemplo, detergente" />
          {abierto && sugerencias.length > 0 && <ul id={`${id}-opciones`} role="listbox" aria-label="Insumos ya cargados"
            className="absolute z-10 mt-1 max-h-52 w-full overflow-y-auto rounded-lg border bg-white shadow-lg">
            {sugerencias.map((item, i) => <li key={item.id} id={`${id}-opcion-${i}`} role="option" aria-selected={activo === i}>
              <button type="button" tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={() => elegir(item.nombre)}
                className={`w-full px-3 py-2 text-left text-sm hover:bg-slate-100 ${activo === i ? "bg-slate-100" : ""}`}>{item.nombre}</button>
            </li>)}
          </ul>}
          <p className="mt-1 text-xs text-slate-500">Buscá uno existente o escribí uno nuevo; quedará disponible para próximas solicitudes.</p>
          {errorBusqueda && <p role="status" className="mt-1 text-xs text-amber-700">No se pudieron cargar las sugerencias. Podés escribir el nombre completo.</p>}
        </div>
        <div>
          <label htmlFor={`${id}-cantidad`} className="mb-1 block text-sm font-medium">Cantidad</label>
          <Input id={`${id}-cantidad`} value={datos.cantidad} type="text" inputMode="decimal" required maxLength={13}
            onChange={(e) => cambiar("cantidad", e.target.value)} placeholder="Por ejemplo, 5" />
        </div>
        <div>
          <label htmlFor={`${id}-unidad`} className="mb-1 block text-sm font-medium">Unidad</label>
          <select id={`${id}-unidad`} value={unidadPersonalizada ? "otra" : datos.unidad} required
            onChange={(e) => {
              const personalizada = e.target.value === "otra";
              setUnidadPersonalizada(personalizada);
              cambiar("unidad", personalizada ? "" : e.target.value);
            }} className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm">
            {UNIDADES.map((unidad) => <option key={unidad} value={unidad}>{unidad}</option>)}
            <option value="otra">Otra unidad…</option>
          </select>
          {unidadPersonalizada && <div className="mt-2">
            <label htmlFor={`${id}-otra-unidad`} className="mb-1 block text-sm font-medium">Especificar unidad</label>
            <Input id={`${id}-otra-unidad`} value={datos.unidad} required maxLength={40}
              onChange={(e) => cambiar("unidad", e.target.value)} placeholder="Por ejemplo, bidones" />
          </div>}
        </div>
        <div className="sm:col-span-2">
          <label htmlFor={`${id}-observaciones`} className="mb-1 block text-sm font-medium">Observaciones <span className="font-normal text-slate-500">(opcional)</span></label>
          <textarea id={`${id}-observaciones`} value={datos.observaciones} maxLength={1000} rows={3}
            onChange={(e) => cambiar("observaciones", e.target.value)} className="w-full rounded-md border border-slate-300 p-2 text-sm" />
        </div>
      </fieldset>
      {!editando && <p className="text-xs text-slate-500">{esAdmin ? "Tu solicitud quedará aprobada automáticamente." : "Tu solicitud quedará pendiente de aprobación."}</p>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancelar} disabled={guardando}>Cancelar</Button>
        <Button type="submit" disabled={guardando}>{guardando ? "Guardando…" : editando ? "Guardar cambios" : "Crear solicitud"}</Button>
      </div>
    </form>
  </CardContent></Card>;
}

export default function InsumosPanel({ usuarioActual }) {
  const [vista, setVista] = useState("nueva");
  const [borradorFiltros, setBorradorFiltros] = useState(FILTROS_VACIOS);
  const [filtros, setFiltros] = useState(FILTROS_VACIOS);
  const [pagina, setPagina] = useState(0);
  const [formulario, setFormulario] = useState({ ...FORMULARIO_VACIO });
  const [versionFormulario, setVersionFormulario] = useState(0);
  const [detalleId, setDetalleId] = useState(null);
  const [confirmacion, setConfirmacion] = useState(null);
  const [errorAccion, setErrorAccion] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [errorFiltros, setErrorFiltros] = useState("");
  const { solicitudes, total, cargando, error, guardando, recargar, guardar, cambiarEstado } = useInsumosSupabase({ usuarioActual, vista, filtros, pagina });
  const esAdmin = usuarioActual?.rol === "Admin";
  if (!puedeUsarInsumos(usuarioActual)) return null;

  const cambiarVista = (nueva) => {
    if (guardando || nueva === vista) return;
    setVista(nueva); setPagina(0); setFiltros(FILTROS_VACIOS); setBorradorFiltros(FILTROS_VACIOS);
    setErrorFiltros(""); setErrorAccion(""); setMensaje(""); setDetalleId(null); setConfirmacion(null); setFormulario({ ...FORMULARIO_VACIO });
    setVersionFormulario((prev) => prev + 1);
  };
  const aplicarFiltros = (e) => {
    e.preventDefault();
    if (borradorFiltros.desde && borradorFiltros.hasta && borradorFiltros.desde > borradorFiltros.hasta) {
      setErrorFiltros("La fecha desde no puede ser posterior a la fecha hasta."); return;
    }
    setErrorFiltros(""); setFiltros({ ...borradorFiltros }); setPagina(0); setDetalleId(null);
  };
  const guardarFormulario = async (datos) => {
    const editando = Boolean(formulario.id);
    await guardar(datos, formulario.id || null);
    setFormulario({ ...FORMULARIO_VACIO });
    setVersionFormulario((prev) => prev + 1);
    setErrorAccion("");
    if (editando) {
      setVista("solicitudes"); setPagina(0); setDetalleId(null);
    }
    setMensaje(editando ? "Cambios guardados." : esAdmin ? "Solicitud creada y aprobada." : "Solicitud creada. Quedó pendiente de aprobación.");
  };
  const confirmarEstado = async () => {
    setErrorAccion("");
    try {
      await cambiarEstado(confirmacion.solicitud, confirmacion.estado);
      setConfirmacion(null); setMensaje("Estado actualizado.");
      if (solicitudes.length === 1 && pagina > 0) setPagina(pagina - 1); else await recargar();
    } catch (fallo) { setErrorAccion(fallo.message); }
  };
  const campoFiltro = (campo, valor) => setBorradorFiltros((prev) => ({ ...prev, [campo]: valor }));
  const cantidadVisible = (valor) => Number(valor).toLocaleString("es-AR", { maximumFractionDigits: 3 });

  return <section className="min-w-0 space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-xl font-semibold">Insumos</h2>
    </div>
    <div className="flex flex-wrap gap-2" aria-label="Vistas de insumos">
      {[['nueva', 'Nueva solicitud'], ['solicitudes', 'Solicitudes'], ['historial', 'Historial']].map(([valor, texto]) => <Button key={valor} variant={vista === valor ? "default" : "outline"}
        aria-pressed={vista === valor} disabled={guardando} onClick={() => cambiarVista(valor)}>{texto}</Button>)}
    </div>
    {mensaje && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{mensaje}</p>}
    {vista === "nueva" && <FormularioSolicitud key={formulario.id || `nueva-${versionFormulario}`} inicial={formulario} editando={Boolean(formulario.id)}
      guardando={guardando} esAdmin={esAdmin} onGuardar={guardarFormulario} onCancelar={() => cambiarVista("solicitudes")} />}
    {vista !== "nueva" && <>
    <Card><CardContent>
      <form onSubmit={aplicarFiltros} autoComplete="off" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div><label htmlFor="insumos-filtro-texto" className="mb-1 block text-xs font-medium">Buscar insumo</label><Input id="insumos-filtro-texto" autoComplete="off" value={borradorFiltros.texto} onChange={(e) => campoFiltro("texto", e.target.value)} /></div>
        <div><label htmlFor="insumos-filtro-usuario" className="mb-1 block text-xs font-medium">Solicitante</label><Input id="insumos-filtro-usuario" autoComplete="off" value={borradorFiltros.solicitante} onChange={(e) => campoFiltro("solicitante", e.target.value)} /></div>
        <div><label htmlFor="insumos-filtro-estado" className="mb-1 block text-xs font-medium">Estado</label>
          <select id="insumos-filtro-estado" className="h-9 w-full rounded-md border border-slate-300 bg-white px-2 text-sm" value={borradorFiltros.estado} onChange={(e) => campoFiltro("estado", e.target.value)}>
            <option value="">Todos</option>{(vista === "solicitudes" ? ["Pendiente", "Aprobado"] : ["Rechazado", "Comprado"]).map((estado) => <option key={estado}>{estado}</option>)}
          </select>
        </div>
        <div><label htmlFor="insumos-filtro-desde" className="mb-1 block text-xs font-medium">Desde</label><Input id="insumos-filtro-desde" type="date" value={borradorFiltros.desde} onChange={(e) => campoFiltro("desde", e.target.value)} /></div>
        <div><label htmlFor="insumos-filtro-hasta" className="mb-1 block text-xs font-medium">Hasta</label><Input id="insumos-filtro-hasta" type="date" value={borradorFiltros.hasta} onChange={(e) => campoFiltro("hasta", e.target.value)} /></div>
        <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-5">
          <Button type="submit" variant="outline" disabled={cargando || guardando}>Filtrar</Button>
          <Button type="button" variant="ghost" disabled={guardando} onClick={() => { setFiltros(FILTROS_VACIOS); setBorradorFiltros(FILTROS_VACIOS); setPagina(0); setErrorFiltros(""); }}>Limpiar</Button>
        </div>
        {errorFiltros && <p role="alert" className="text-sm text-red-700 sm:col-span-2 lg:col-span-5">{errorFiltros}</p>}
      </form>
    </CardContent></Card>
    {error && <div className="rounded-lg bg-red-50 p-3"><p role="alert" className="text-sm text-red-700">{error}</p><Button className="mt-2 h-8 text-xs" variant="outline" disabled={cargando} onClick={recargar}>Reintentar</Button></div>}
    {errorAccion && !confirmacion && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{errorAccion}</p>}
    {cargando ? <p role="status" className="text-sm text-slate-500">Cargando solicitudes…</p> : !error && solicitudes.length === 0
      ? <p className="rounded-xl border bg-white p-6 text-sm text-slate-500">No hay solicitudes {vista === "historial" ? "en el historial" : "pendientes o aprobadas"} para los filtros seleccionados.</p>
      : <ul className="space-y-3" aria-label="Listado de solicitudes">
        {solicitudes.map((solicitud) => <li key={solicitud.id} className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2"><h3 className="break-words font-semibold">{solicitud.insumo_nombre}</h3><Estado valor={solicitud.estado} /></div>
              <p className="mt-1 text-sm">{cantidadVisible(solicitud.cantidad)} {solicitud.unidad}</p>
              <p className="mt-1 text-xs text-slate-500">Solicitado por {solicitud.solicitante_nombre} · {formatearFechaInsumo(solicitud.created_at)}</p>
              {solicitud.observaciones && <p className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-600">{solicitud.observaciones}</p>}
            </div>
            <div className="flex flex-wrap gap-2 sm:shrink-0">
              <Button variant="outline" className="h-8 px-3 text-xs" disabled={guardando} onClick={() => setDetalleId(detalleId === solicitud.id ? null : solicitud.id)}>{detalleId === solicitud.id ? "Ocultar detalle" : "Ver detalle"}</Button>
              {puedeEditarSolicitud(solicitud, usuarioActual) && <Button variant="outline" className="h-8 px-3 text-xs" disabled={guardando} onClick={() => { setVista("nueva"); setFormulario({ id: solicitud.id, nombre: solicitud.insumo_nombre, cantidad: String(solicitud.cantidad).replace(".", ","), unidad: solicitud.unidad, observaciones: solicitud.observaciones || "" }); setMensaje(""); }}>Editar</Button>}
              {esAdmin && (solicitud.estado === "Pendiente" ? ["Aprobado", "Rechazado"] : solicitud.estado === "Aprobado" ? ["Comprado"] : []).map((estado) => <Button key={estado} variant={estado === "Rechazado" ? "outline" : "default"}
                className="h-8 px-3 text-xs" disabled={guardando} onClick={() => { setConfirmacion({ solicitud, estado }); setErrorAccion(""); }}>{estado === "Aprobado" ? "Aprobar" : estado === "Rechazado" ? "Rechazar" : "Confirmar compra"}</Button>)}
            </div>
          </div>
          {detalleId === solicitud.id && <dl className="mt-3 grid gap-2 border-t pt-3 text-xs text-slate-600 sm:grid-cols-2">
            <div><dt className="font-medium">Solicitud creada</dt><dd>{solicitud.solicitante_nombre} · {formatearFechaInsumo(solicitud.created_at)}</dd></div>
            {solicitud.editado_por && <div><dt className="font-medium">Última edición</dt><dd>{solicitud.editado_por} · {formatearFechaInsumo(solicitud.editado_en)}</dd></div>}
            {solicitud.aprobado_por && <div><dt className="font-medium">Aprobación</dt><dd>{solicitud.aprobado_por} · {formatearFechaInsumo(solicitud.aprobado_en)}</dd></div>}
            {solicitud.rechazado_por && <div><dt className="font-medium">Rechazo</dt><dd>{solicitud.rechazado_por} · {formatearFechaInsumo(solicitud.rechazado_en)}</dd></div>}
            {solicitud.comprado_por && <div><dt className="font-medium">Compra confirmada</dt><dd>{solicitud.comprado_por} · {formatearFechaInsumo(solicitud.comprado_en)}</dd></div>}
          </dl>}
        </li>)}
      </ul>}
    {!error && <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
      <span>{total} solicitud{total === 1 ? "" : "es"} · Página {pagina + 1} de {Math.max(1, Math.ceil(total / TAMANO_PAGINA))}</span>
      <div className="flex gap-2"><Button variant="outline" className="h-8 text-xs" disabled={cargando || guardando || pagina === 0} onClick={() => { setPagina(pagina - 1); setDetalleId(null); }}>Anterior</Button>
        <Button variant="outline" className="h-8 text-xs" disabled={cargando || guardando || (pagina + 1) * TAMANO_PAGINA >= total} onClick={() => { setPagina(pagina + 1); setDetalleId(null); }}>Siguiente</Button></div>
    </div>}
    </>}
    {confirmacion && <ConfirmarEstado confirmacion={confirmacion} guardando={guardando} error={errorAccion}
      onVolver={() => setConfirmacion(null)} onConfirmar={confirmarEstado} />}
  </section>;
}
