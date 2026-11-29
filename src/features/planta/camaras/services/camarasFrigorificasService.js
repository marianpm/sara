  export async function exportarAuditoriaCamarasFrio({
  mes,
  camaraNumero = null,
}) {
  const response = await fetch(
    `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/camaras-frio-exportar-auditoria`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
      },
      body: JSON.stringify({
        mes,
        camaraNumero,
      }),
    }
  );

  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || "No se pudo generar la planilla");
  }

  const blob = await response.blob();
  const disposition = response.headers.get("content-disposition") || "";
  const match = disposition.match(/filename="?([^"]+)"?/);
  const filename = match?.[1] || "Temperaturas_Camaras.xlsx";

  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;

  document.body.appendChild(link);
  link.click();
  link.remove();

  window.URL.revokeObjectURL(url);
}

export async function imprimirAuditoriaCamarasFrio({
  mes,
  camaraNumero = null,
}) {
  const printWindow = window.open("", "_blank");

  if (!printWindow) {
    throw new Error("El navegador bloqueó la ventana de impresión");
  }

  printWindow.document.open();
  printWindow.document.write(`
    <!doctype html>
    <html>
      <head>
        <title>Preparando impresión...</title>
      </head>
      <body style="font-family: Arial, sans-serif; padding: 24px;">
        Preparando impresión...
      </body>
    </html>
  `);
  printWindow.document.close();

  const response = await fetch(
    `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/camaras-frio-imprimir-auditoria`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
      },
      body: JSON.stringify({
        mes,
        camaraNumero,
      }),
    }
  );

  if (!response.ok) {
    const text = await response.text();
    printWindow.close();
    throw new Error(text || "No se pudo preparar la impresión");
  }

  const html = await response.text();

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
}