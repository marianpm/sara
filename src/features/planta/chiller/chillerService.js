const baseUrl = import.meta.env.VITE_SUPABASE_URL;
const publicKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const sessionKey = "sara.chiller.session." + baseUrl;
let sessionGeneration = 0;
export const CHILLER_SESSION_EVENT = "sara:chiller-sesion";

function notify() { window.dispatchEvent(new Event(CHILLER_SESSION_EVENT)); }
export function limpiarSesionChiller() {
  sessionGeneration += 1;
  localStorage.removeItem(sessionKey);
  notify();
}
async function request(options = {}) {
  const { horas, ...init } = options;
  const url = baseUrl + "/functions/v1/chiller-monitor" + (horas ? "?horas=" + horas : "");
  const response = await fetch(url, {
    ...init,
    headers: { apikey: publicKey, "Content-Type": "application/json", ...init.headers },
  });
  let data;
  try { data = await response.json(); } catch { data = null; }
  if (!response.ok || !data?.success) {
    const error = new Error(data?.error || "No se pudo consultar el Chiller.");
    error.status = response.status;
    throw error;
  }
  return data;
}
export async function crearSesionChiller(usuario, clave) {
  const generation = sessionGeneration;
  const data = await request({ method: "POST", body: JSON.stringify({ accion: "sesion", usuario, clave }) });
  if (generation !== sessionGeneration) return;
  localStorage.setItem(sessionKey, data.token);
  notify();
}
export function consultarChiller(horas, signal) {
  const token = localStorage.getItem(sessionKey);
  if (!token) {
    const error = new Error("Iniciá sesión nuevamente para consultar el Chiller.");
    error.status = 401;
    return Promise.reject(error);
  }
  return request({ horas, signal, headers: { "x-sara-session": token } });
}
