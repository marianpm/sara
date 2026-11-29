import { useState } from "react";
import {
  exportarAuditoriaCamarasFrio,
  imprimirAuditoriaCamarasFrio,
} from "../services/camarasFrigorificasService";
import { Card, CardContent } from "../../../../shared/ui/card";
import { Button } from "../../../../shared/ui/button";

function ExportarAuditoriaCamarasPanel() {
  const [mes, setMes] = useState(new Date().getMonth() + 1);
  const [camaraNumero, setCamaraNumero] = useState("");
  const [generando, setGenerando] = useState(false);
  const [error, setError] = useState("");

  const generarExcel = async () => {
    try {
      setGenerando(true);
      setError("");

      await exportarAuditoriaCamarasFrio({
        mes: Number(mes),
        camaraNumero: camaraNumero ? Number(camaraNumero) : null,
      });
    } catch (err) {
      console.error(err);
      setError(err.message || "No se pudo generar la planilla");
    } finally {
      setGenerando(false);
    }
  };

  const imprimirPlanilla = async () => {
    try {
      setGenerando(true);
      setError("");

      await imprimirAuditoriaCamarasFrio({
        mes: Number(mes),
        camaraNumero: camaraNumero ? Number(camaraNumero) : null,
      });
    } catch (err) {
      console.error(err);
      setError(err.message || "No se pudo imprimir la planilla");
    } finally {
      setGenerando(false);
    }
  };

  return (
    <Card>
      <CardContent className="space-y-4">
        <div>
          <h3 className="text-lg font-semibold">Exportar auditoría</h3>

          <p className="text-sm text-slate-500">
            Genera una planilla Excel mensual con las temperaturas de inicio y final de cada día laboral.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
          <div className="grid gap-3 lg:grid-cols-[180px_minmax(220px,1fr)_auto] lg:items-end">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700">
                Mes
              </label>

              <select
                value={mes}
                onChange={(e) => setMes(e.target.value)}
                className="h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
              >
                <option value={1}>Enero</option>
                <option value={2}>Febrero</option>
                <option value={3}>Marzo</option>
                <option value={4}>Abril</option>
                <option value={5}>Mayo</option>
                <option value={6}>Junio</option>
                <option value={7}>Julio</option>
                <option value={8}>Agosto</option>
                <option value={9}>Septiembre</option>
                <option value={10}>Octubre</option>
                <option value={11}>Noviembre</option>
                <option value={12}>Diciembre</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700">
                Cámara
              </label>

              <select
                value={camaraNumero}
                onChange={(e) => setCamaraNumero(e.target.value)}
                className="h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="">Todas las cámaras</option>
                <option value={1}>Cámara 1</option>
                <option value={2}>Cámara 2</option>
                <option value={3}>Cámara 3</option>
                <option value={4}>Cámara 4</option>
                <option value={5}>Cámara 5</option>
                <option value={6}>Cámara 6</option>
                <option value={7}>Cámara 7</option>
              </select>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                className="h-9 px-4 text-xs"
                onClick={generarExcel}
                disabled={generando}
              >
                {generando ? "Generando..." : "Generar Excel"}
              </Button>

              <Button
                type="button"
                variant="outline"
                className="h-9 px-4 text-xs"
                onClick={imprimirPlanilla}
                disabled={generando}
              >
                Imprimir
              </Button>
            </div>
          </div>

          {error && (
            <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}

          <p className="mt-3 text-xs text-slate-500">
            Se toma la lectura más cercana a las 7:00 y a las 12:30, con una tolerancia de 15 minutos.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

export default function CamarasFrigorificasPanel() {
  const [vista, setVista] = useState("panel");

  return (
    <section className="space-y-4">
      <Card>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl font-semibold">Cámaras frigoríficas</h2>
              <p className="text-sm text-slate-500">Auditoría de temperaturas de las cámaras.</p>
            </div>
            <div className="flex flex-wrap gap-2 rounded-full bg-slate-100 p-1">
              {[
                ["panel", "Panel"],
                ["logs", "Logs"],
                ["auditoria", "Exportar auditoría"],
              ].map(([valor, etiqueta]) => (
                <Button key={valor} type="button"
                  variant={vista === valor ? "default" : "ghost"}
                  className="rounded-full text-xs sm:text-sm"
                  onClick={() => setVista(valor)}>
                  {etiqueta}
                </Button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {vista === "auditoria" ? <ExportarAuditoriaCamarasPanel /> : (
        <Card>
          <CardContent>
            <p role="status" className="py-6 text-center text-sm text-slate-500">No disponible</p>
          </CardContent>
        </Card>
      )}
    </section>
  );
}
