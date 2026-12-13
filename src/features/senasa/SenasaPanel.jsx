import { useState } from "react";
import { Card, CardContent } from "../../shared/ui/card";
import { Button } from "../../shared/ui/button";

export default function SenasaPanel() {
  const [error, setError] = useState("");

  const imprimir = () => {
    setError("");
    const ventana = window.open(
      `${import.meta.env.BASE_URL}senasa/imprimir.html`,
      "_blank"
    );

    if (!ventana) {
      setError("El navegador bloqueó la ventana de impresión. Permití las ventanas emergentes y volvé a intentar.");
      return;
    }

    ventana.opener = null;
  };

  return (
    <Card>
      <CardContent>
        <div>
          <h1 className="text-2xl font-semibold">Senasa</h1>
          <p className="text-sm text-slate-500">
            Planillas de inspección de limpieza y sanitización.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 space-y-3">
          <div>
            <h2 className="text-lg font-semibold">POES</h2>
            <p className="text-sm text-slate-600">
              Imprimí las 6 hojas del archivo original, con sus tablas y textos.
            </p>
          </div>
          <Button type="button" variant="outline" onClick={imprimir}>
            Imprimir
          </Button>
          <p className="text-xs text-slate-500">
            Se abrirá una ventana con las 6 hojas listas para imprimir en A4 horizontal.
          </p>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        </div>
      </CardContent>
    </Card>
  );
}
