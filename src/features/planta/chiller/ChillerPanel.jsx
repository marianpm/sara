import { useEffect, useState } from "react";
import { Area, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardContent } from "../../../shared/ui/card";
import { Button } from "../../../shared/ui/button";
import { CHILLER_SESSION_EVENT, consultarChiller } from "./chillerService";
import { getTemperatureLevel } from "./chillerTemperature";

const dateFormat = new Intl.DateTimeFormat("es-AR", {
  timeZone: "America/Argentina/Buenos_Aires", day: "2-digit", month: "2-digit",
  hour: "2-digit", minute: "2-digit",
});
const timeFormat = new Intl.DateTimeFormat("es-AR", {
  timeZone: "America/Argentina/Buenos_Aires", hour: "2-digit", minute: "2-digit",
});
const numberFormat = new Intl.NumberFormat("es-AR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const temperature = value => typeof value === "number" && Number.isFinite(value)
  ? numberFormat.format(value) + " °C" : "—";
const date = value => value && Number.isFinite(new Date(value).getTime()) ? dateFormat.format(new Date(value)) : "Sin reporte";
const LABELS = { ok: "Lectura reciente", sin_conexion: "Sin conexión", desactualizada: "Lectura desactualizada",
  sin_datos: "Sin datos", error: "Error de consulta", vacio: "Esperando primera lectura" };

const TEMPERATURE_CARD_CLASSES = {
  neutral: "border-slate-200 bg-slate-50",
  normal: "border-emerald-200 bg-emerald-50",
  warning: "border-amber-200 bg-amber-50",
  critical: "border-red-200 bg-red-50",
};

function SummaryTooltip({ active, payload, label }) {
  const point = payload?.[0]?.payload;
  if (!active || !point || typeof point.temperatura !== "number") return null;
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-sm">
      <p className="font-medium">{date(label)} · bloque de 20 minutos</p>
      <p className="mt-1">Promedio: {temperature(point.temperatura)}</p>
      <p>Mínimo: {temperature(point.minimo)}</p>
      <p>Máximo: {temperature(point.maximo)}</p>
      <p className="mt-1 text-slate-500">{point.muestras} lecturas válidas</p>
    </div>
  );
}

export default function ChillerPanel({ usuarioActual }) {
  const [horas, setHoras] = useState(24);
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 30000);
    const session = () => setRevision(n => n + 1);
    window.addEventListener(CHILLER_SESSION_EVENT, session);
    return () => { clearInterval(tick); window.removeEventListener(CHILLER_SESSION_EVENT, session); };
  }, []);
  useEffect(() => {
    let closed = false;
    let busy = false;
    const controller = new AbortController();
    async function load() {
      if (busy || closed) return;
      busy = true;
      setLoading(true);
      try {
        const result = await consultarChiller(horas, controller.signal);
        if (!closed) { setData({ ...result, clockOffset: Date.parse(result.ahora) - Date.now() }); setError(null); }
      } catch (err) {
        if (!closed && err.name !== "AbortError") {
          setError({ message: err.message, status: err.status });
          // Una sesión inválida no conserva datos de la sesión anterior.
          if ([401, 403].includes(err.status)) setData(null);
        }
      } finally {
        busy = false;
        if (!closed) setLoading(false);
      }
    }
    void load();
    const timer = setInterval(() => { if (!document.hidden) void load(); }, 60000);
    const visible = () => { if (!document.hidden) void load(); };
    document.addEventListener("visibilitychange", visible);
    return () => { closed = true; controller.abort(); clearInterval(timer); document.removeEventListener("visibilitychange", visible); };
  }, [horas, revision, usuarioActual?.id]);

  const latest = data?.ultima;
  const lastValid = data?.ultimaValida;
  const serverNow = now + (data?.clockOffset || 0);
  const ageLimit = data?.maxEdadMs || 600000;
  const oldCapture = latest && serverNow - Date.parse(latest.registrado_en) > ageLimit;
  const oldReport = latest && serverNow - Date.parse(latest.temperatura_reportada_en) > ageLimit;
  const status = error ? "error" : !latest ? "vacio" :
    oldCapture || (latest.estado === "ok" && oldReport) ? "desactualizada" : latest.estado;
  const current = status === "ok";
  const history = data?.historial || [];
  const summarized = data?.intervaloMinutos === 20;
  const validCount = history.filter(point => typeof point.temperatura === "number").length;
  const settings = latest?.temperatura_arranque_c !== null && latest?.temperatura_arranque_c !== undefined ? latest : lastValid;
  const temperatureLevel = getTemperatureLevel(
    current ? latest?.temperatura_c : null, settings?.temperatura_arranque_c, settings?.temperatura_corte_c,
  );
  const tone = current ? "bg-emerald-50 text-emerald-800 border-emerald-200" :
    status === "sin_conexion" ? "bg-red-50 text-red-800 border-red-200" :
    "bg-amber-50 text-amber-900 border-amber-200";
  const compressor = current && typeof latest?.compresor_activo === "boolean"
    ? latest.compresor_activo ? "Activo" : "En reposo" : "Sin dato actual";

  return (
    <section className="space-y-4" aria-label="Chiller de glicol">
      <Card>
        <CardContent>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">Chiller de glicol</h2>
              <p className="text-sm text-slate-500">Temperatura del circuito que suministra frío a las cámaras.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span role="status" className={"rounded-full border px-3 py-1 text-xs font-medium " + tone}>
                {LABELS[status] || "Sin datos"}
              </span>
              <Button type="button" variant="outline" disabled={loading} onClick={() => setRevision(n => n + 1)}>
                {loading ? "Consultando…" : "Actualizar"}
              </Button>
            </div>
          </div>
          {error && <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            <p>{error.message}</p>
            {error.status === 401 && <Button type="button" variant="outline" className="mt-2"
              onClick={() => window.dispatchEvent(new Event("sara:abrir-login"))}>Iniciar sesión</Button>}
          </div>}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className={"rounded-2xl border p-4 " + TEMPERATURE_CARD_CLASSES[temperatureLevel]}>
              <p className="text-sm text-slate-600">Temperatura del glicol</p>
              <p className="mt-2 text-4xl font-semibold tracking-tight text-slate-900">{temperature(current ? latest.temperatura_c : null)}</p>
              <p className="mt-2 text-xs text-slate-500">{current ? "Reporte: " + date(latest.temperatura_reportada_en) :
                lastValid ? "Última válida: " + temperature(lastValid.temperatura_c) + " · " + date(lastValid.temperatura_reportada_en)
                : "Aún no hay una lectura reciente y válida."}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 p-4">
              <p className="text-sm text-slate-600">Compresor</p>
              <p className="mt-2 text-2xl font-semibold text-slate-900">{compressor}</p>
              <p className="mt-2 text-xs text-slate-500">Estado informado por el controlador.</p>
            </div>
            <div className="rounded-2xl border border-slate-200 p-4">
              <p className="text-sm text-slate-600">Arranque configurado</p>
              <p className="mt-2 text-2xl font-semibold text-slate-900">{temperature(settings?.temperatura_arranque_c)}</p>
              <p className="mt-2 text-xs text-slate-500">Solo consulta.</p>
            </div>
            <div className="rounded-2xl border border-slate-200 p-4">
              <p className="text-sm text-slate-600">Corte configurado</p>
              <p className="mt-2 text-2xl font-semibold text-slate-900">{temperature(settings?.temperatura_corte_c)}</p>
              <p className="mt-2 text-xs text-slate-500">Solo consulta.</p>
            </div>
          </div>
          {!current && latest?.error_mensaje && <p className={latest.estado === "sin_conexion" ? "text-sm text-red-700" : "text-sm text-amber-800"}>{latest.error_mensaje}</p>}
          {oldCapture && <p className="text-sm text-amber-800">No llegaron nuevas capturas en los últimos diez minutos.</p>}
          {latest?.fault_value > 0 && <p className="text-sm text-amber-800">El controlador informa una falla (valor {latest.fault_value}). Revisá el equipo.</p>}
          <p className="text-xs text-slate-500">Última consulta al equipo: {date(latest?.registrado_en)}. Capturas cada cinco minutos, incluso con Sara cerrada.</p>
        </CardContent>
      </Card>
      <Card>
        <CardContent>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold">Historial de temperatura</h3>

            </div>
            <div className="flex gap-2" aria-label="Período del historial">
              {[[24, "24 horas"], [168, "7 días"]].map(([value, label]) =>
                <Button key={value} type="button" variant={horas === value ? "default" : "outline"}
                  aria-pressed={horas === value} onClick={() => { if (horas !== value) { setData(null); setHoras(value); } }}>{label}</Button>)}
            </div>
          </div>
          {validCount ? <div className="h-80 w-full" role="img" aria-label={"Temperatura del glicol durante " + (horas === 24 ? "24 horas" : "7 días")}>
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={history} margin={{ top: 16, right: 24, bottom: 8, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="time" type="number" scale="time" domain={[serverNow - horas * 3600000, serverNow]}
                  tickFormatter={value => horas === 24 ? timeFormat.format(value) : dateFormat.format(value)}
                  minTickGap={48} tick={{ fontSize: 11 }} />
                <YAxis domain={["auto", "auto"]} tickFormatter={value => numberFormat.format(value)} width={48} tick={{ fontSize: 11 }} />
                <Tooltip content={summarized ? <SummaryTooltip /> : undefined} labelFormatter={value => dateFormat.format(value)}
                  formatter={value => [temperature(value), "Glicol"]} />
                {typeof settings?.temperatura_arranque_c === "number" &&
                  <ReferenceLine ifOverflow="extendDomain" y={settings.temperatura_arranque_c} stroke="#d97706" strokeDasharray="5 5" />}
                {typeof settings?.temperatura_corte_c === "number" &&
                  <ReferenceLine ifOverflow="extendDomain" y={settings.temperatura_corte_c} stroke="#64748b" strokeDasharray="5 5" />}
                {summarized && <Area dataKey="rango" name="Mínimo y máximo" type="linear" fill="#14b8a6"
                  fillOpacity={0.18} stroke="none" connectNulls={false} isAnimationActive={false} />}
                <Line dataKey="temperatura" name={summarized ? "Promedio" : "Glicol"} type="linear" stroke="#0d9488" strokeWidth={2}
                  connectNulls={false} dot={validCount === 1 ? { r: 4 } : false} activeDot={{ r: 5 }} isAnimationActive={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div> : <p role="status" className="py-12 text-center text-sm text-slate-500">
            {loading ? "Cargando historial…" : "Todavía no hay temperaturas válidas en este período."}
          </p>}
          {summarized && <p className="text-xs text-slate-500">Promedios cada 20 minutos. La franja muestra el mínimo y el máximo de cada bloque.</p>}
          <p className="text-xs text-slate-500">{summarized ? "Los espacios indican bloques con datos incompletos." : "Los espacios indican períodos sin lecturas válidas."} Las líneas punteadas muestran los valores configurados de arranque y corte de la última consulta disponible.</p>

        </CardContent>
      </Card>
    </section>
  );
}
