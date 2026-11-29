// src/features/entregas/components/EntregasPanel.jsx
import { formatearKg } from "../../../shared/utils/formatoPeso";
import React, { useState } from "react";
import { Card, CardContent } from "../../../shared/ui/card";
import { Button } from "../../../shared/ui/button";
import {
  formatFecha,
  agruparPorFecha,
  pedidoEstaPesado,
  filtrarPedidosPorFecha,
  calcularPesoPromedioProducto,
  formatearKgPromedio,
} from "../../pedidos/utils/pedidosUtils";
import DetalleClienteModal from "../../clientes/components/DetalleClienteModal";
import HojaRutaModal from "../../pedidos/components/HojaRutaModal";

function pedidoBloqueadoPorFactura(pedido) {
  const estadoFactura = pedido?.factura_estado ?? "no_facturado";

  if (pedido?.factura_id_actual) return true;

  return !["no_facturado", "sin_factura"].includes(estadoFactura);
}

export default function EntregasPanel({
  pedidos,
  filtroFecha,
  setFiltroFecha,
  setConfirmConfig,
  usuarioActual,
  clientesSupabase = [],
}) {
  const [clienteDetalle, setClienteDetalle] = useState(null);

  const abrirDetalleCliente = (pedido) => {
    if (!pedido?.clienteRegistro) {
      console.warn("El pedido no tiene clienteRegistro:", pedido);
      return;
    }

    setClienteDetalle(pedido.clienteRegistro);
  };

  const cerrarDetalleCliente = () => setClienteDetalle(null);

  const pedidosFiltrados = filtrarPedidosPorFecha(pedidos, filtroFecha);

  const pedidosPendientesPesaje = pedidosFiltrados.filter(
    (p) => !pedidoEstaPesado(p) && !p.entregado
  );

  const pedidosEntregas = pedidosFiltrados.filter(
    (p) => pedidoEstaPesado(p) && !p.entregado
  );

  const entregasEnvio = pedidosEntregas.filter(
    (p) => p.tipoEntrega === "Envio"
  );
  const entregasRetiro = pedidosEntregas.filter(
    (p) => p.tipoEntrega === "Retiro"
  );

  const entregasEnvioAgrupadas = agruparPorFecha(entregasEnvio);
  const entregasRetiroAgrupadas = agruparPorFecha(entregasRetiro);

  const [hojaRutaConfig, setHojaRutaConfig] = useState(null);

  const abrirHojaRuta = (fecha, lista) => setHojaRutaConfig({ fecha, lista });
  const cerrarHojaRuta = () => setHojaRutaConfig(null);

  return (
    <Card>
      <CardContent className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-semibold">Entregas</h2>
          <div className="flex gap-2">
            <Button
              variant={filtroFecha === "hoy" ? "default" : "outline"}
              className="h-8 px-3 text-xs"
              onClick={() => setFiltroFecha("hoy")}
            >
              Hoy
            </Button>
            <Button
              variant={filtroFecha === "semana" ? "default" : "outline"}
              className="h-8 px-3 text-xs"
              onClick={() => setFiltroFecha("semana")}
            >
              Semana
            </Button>
            <Button
              variant={filtroFecha === "todas" ? "default" : "outline"}
              className="h-8 px-3 text-xs"
              onClick={() => setFiltroFecha("todas")}
            >
              Todas
            </Button>
          </div>
        </div>

        {pedidosPendientesPesaje.length > 0 && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-orange-200 bg-orange-50 px-3 py-2 text-sm text-orange-900">
            <div>
              <span className="font-semibold">
                Existen pedidos pendientes de pesaje
              </span>
              <span className="ml-2 text-orange-800">
                ({pedidosPendientesPesaje.length})
              </span>
            </div>
            <span className="text-orange-700">⚠️</span>
          </div>
        )}

        {Object.keys(entregasEnvioAgrupadas).length === 0 &&
          Object.keys(entregasRetiroAgrupadas).length === 0 && (
            <p className="text-sm text-slate-600">
              No hay pedidos pendientes de entrega.
            </p>
          )}

        <div className="space-y-2">
          <h3 className="text-lg font-semibold">Envíos</h3>
          {Object.keys(entregasEnvioAgrupadas).length === 0 && (
            <p className="text-sm text-slate-600">No hay envíos pendientes.</p>
          )}

          {Object.entries(entregasEnvioAgrupadas).map(([fecha, lista]) => (
            <div key={fecha} className="space-y-2">
              <div className="mt-2 flex items-center gap-3">
                <h4 className="text-sm font-semibold">
                  {formatFecha(fecha)}{" "}
                  <span className="text-slate-500 font-normal">
                    (Pedidos: {lista.length})
                  </span>
                </h4>

                <Button
                  variant="outline"
                  className="h-7 rounded-full px-3 text-xs"
                  onClick={() => abrirHojaRuta(fecha, lista)}
                >
                  Hoja de ruta
                </Button>
              </div>

              <ul className="space-y-2">
                {lista.map((p, i) => {
                  const indexGlobal = pedidos.indexOf(p);
                  const bloqueoFactura = pedidoBloqueadoPorFactura(p);
                  return (
                    <li
                      key={i}
                      className="border border-slate-200 rounded-xl p-3 flex items-center justify-between bg-slate-50"
                    >
                      <div className="text-sm">
                        <div className="font-semibold">
                          <button
                            type="button"
                            className="text-left font-semibold text-slate-900 hover:underline"
                            onClick={() => abrirDetalleCliente(p)}
                          >
                            {p.cliente}
                          </button>{" "}
                          <span className="text-slate-500">
                            ({p.marca} — {p.tipoEntrega} — {p.tipo_factura})
                          </span>
                        </div>
                        <ul className="list-disc list-inside">
                          {p.productos.map((prod, idx) => {
                            const promedio = calcularPesoPromedioProducto(prod);

                            return (
                              <li key={idx}>
                                {prod.productoNombre} — {prod.presentacion} x {prod.cantidad}

                                {usuarioActual?.rol === "Admin" && (
                                  <> — ({prod.precioPorKg} $/kg)</>
                                )}

                                {promedio != null && (
                                  <span className="text-slate-500">
                                    {" "}
                                    — Prom: {formatearKgPromedio(promedio)}
                                  </span>
                                )}

                                <span className="font-semibold text-slate-900">
                                  {" "}
                                  — {formatearKg(prod.peso)}
                                </span>
                              </li>
                            );
                          })}
                        </ul>

                        {p.notas && (
                          <p className="text-xs text-amber-700 mt-1">
                            Notas: {p.notas}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-col gap-2">
                        <Button
                          variant="default"
                          className="h-8 px-3 text-xs"
                          onClick={() =>
                            setConfirmConfig({
                              type: "marcarEntregado",
                              title: "Marcar entregado",
                              index: indexGlobal,
                            })
                          }
                        >
                          Marcar entregado
                        </Button>

                        <Button
                          variant="destructive"
                          className="h-8 px-3 text-xs"
                          disabled={(usuarioActual?.rol !== "Admin") ||
                              bloqueoFactura}
                          onClick={() =>
                            setConfirmConfig({
                              type: "eliminarPedido",
                              title: "Eliminar pedido",
                              index: indexGlobal,
                            })
                          }
                        >
                          Eliminar
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>

        <div className="space-y-2">
          <h3 className="text-lg font-semibold">Retiros</h3>
          {Object.keys(entregasRetiroAgrupadas).length === 0 && (
            <p className="text-sm text-slate-600">No hay retiros pendientes.</p>
          )}

          {Object.entries(entregasRetiroAgrupadas).map(([fecha, lista]) => (
            <div key={fecha} className="space-y-2">
              <h4 className="text-sm font-semibold mt-2">
                {formatFecha(fecha)}{" "}
                <span className="text-slate-500 font-normal">
                  (Pedidos: {lista.length})
                </span>
              </h4>
              <ul className="space-y-2">
                {lista.map((p, i) => {
                  const indexGlobal = pedidos.indexOf(p);
                  const bloqueoFactura = pedidoBloqueadoPorFactura(p);
                  return (
                    <li
                      key={i}
                      className="border border-slate-200 rounded-xl p-3 flex items-center justify-between bg-slate-50"
                    >
                      <div className="text-sm">
                        <div className="font-semibold">
                          <button
                            type="button"
                            className="text-left font-semibold text-slate-900 hover:underline"
                            onClick={() => abrirDetalleCliente(p)}
                          >
                            {p.cliente}
                          </button>{" "}
                          <span className="text-slate-500">
                            ({p.marca} — {p.tipoEntrega} — {p.tipo_factura})
                          </span>
                        </div>
                        <ul className="list-disc list-inside">
                         {p.productos.map((prod, idx) => {
                            const promedio = calcularPesoPromedioProducto(prod);

                            return (
                              <li key={idx}>
                                {prod.productoNombre} — {prod.presentacion} x {prod.cantidad}

                                {usuarioActual?.rol === "Admin" && (
                                  <> — ({prod.precioPorKg} $/kg)</>
                                )}

                                {promedio != null && (
                                  <span className="text-slate-500">
                                    {" "}
                                    — Prom: {formatearKgPromedio(promedio)}
                                  </span>
                                )}

                                <span className="font-semibold text-slate-900">
                                  {" "}
                                  — {formatearKg(prod.peso)}
                                </span>
                              </li>
                            );
                          })}
                        </ul>

                        {p.notas && (
                          <p className="text-xs text-amber-700 mt-1">
                            Notas: {p.notas}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-col gap-2">
                        <Button
                          variant="default"
                          className="h-8 px-3 text-xs"
                          onClick={() =>
                            setConfirmConfig({
                              type: "marcarEntregado",
                              title: "Marcar entregado",
                              index: indexGlobal,
                            })
                          }
                        >
                          Marcar entregado
                        </Button>
                        <Button
                          variant="destructive"
                          className="h-8 px-3 text-xs"
                          disabled={(usuarioActual?.rol !== "Admin") ||
                              bloqueoFactura}
                          onClick={() =>
                            setConfirmConfig({
                              type: "eliminarPedido",
                              title: "Eliminar pedido",
                              index: indexGlobal,
                            })
                          }
                        >
                          Eliminar
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>

        <DetalleClienteModal
          cliente={clienteDetalle}
          onClose={cerrarDetalleCliente}
        />
        <HojaRutaModal
          abierto={Boolean(hojaRutaConfig)}
          fecha={hojaRutaConfig?.fecha}
          pedidos={hojaRutaConfig?.lista ?? []}
          clientes={clientesSupabase}
          usuarioActual={usuarioActual}
          onClose={cerrarHojaRuta}
        />
      </CardContent>
    </Card>
  );
}