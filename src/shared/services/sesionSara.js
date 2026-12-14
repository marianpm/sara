const baseUrl=import.meta.env.VITE_SUPABASE_URL;
const publicKey=import.meta.env.VITE_SUPABASE_ANON_KEY;
const storageKey="sara.sesion."+baseUrl;
const legacyKey="sara.chiller.session."+baseUrl;
export const SARA_SESSION_EVENT="sara:sesion";
let generation=0;

export function leerSesionGuardada() {
  try { const data=JSON.parse(localStorage.getItem(storageKey));return data?.token&&data?.usuario?data:null; }
  catch { return null; }
}
export const obtenerTokenSara=()=>leerSesionGuardada()?.token||null;
function emit(){window.dispatchEvent(new Event(SARA_SESSION_EVENT));}
export function invalidarSesionSara() {
  generation++;
  localStorage.removeItem(storageKey);
  localStorage.removeItem(legacyKey);
  localStorage.removeItem("sara.usuarioActual");
  emit();
}
async function request({token,body,signal}={}) {
  const response=await fetch(baseUrl+"/functions/v1/sara-sesion",{
    method:body?"POST":"GET",signal,
    headers:{apikey:publicKey,"Content-Type":"application/json",...(token?{"x-sara-session":token}:{})},
    ...(body?{body:JSON.stringify(body)}:{}),
  });
  let data;try{data=await response.json();}catch{data=null;}
  if(!response.ok||!data?.success){
    const error=new Error(data?.error||"No se pudo validar la sesión de Sara.");
    error.status=response.status;throw error;
  }
  return data;
}
function save(data,token) {
  localStorage.setItem(storageKey,JSON.stringify({token,usuario:data.usuario,venceEn:data.venceEn}));
  localStorage.setItem("sara.usuarioActual",JSON.stringify(data.usuario));
  localStorage.removeItem(legacyKey);
  emit();
}
function revoke(token){if(token)void request({token,body:{accion:"cerrar"}}).catch(()=>{});}
export async function iniciarSesionSara(usuario,clave) {
  const revision=++generation,previous=obtenerTokenSara();
  const data=await request({body:{accion:"iniciar",usuario,clave}});
  if(revision!==generation){revoke(data.token);throw new DOMException("Se canceló el inicio de sesión.","AbortError");}
  save(data,data.token);
  if(previous&&previous!==data.token)revoke(previous);
  return data.usuario;
}
export function cerrarSesionSara() {
  const previous=obtenerTokenSara();invalidarSesionSara();revoke(previous);
}
export async function restaurarSesionSara(signal) {
  const revision=generation,token=obtenerTokenSara(),legacy=token?null:localStorage.getItem(legacyKey);
  if(!token&&!legacy)return null;
  try {
    const data=token?await request({token,signal}):
      await request({token:legacy,signal,body:{accion:"migrar"}});
    if(signal?.aborted||revision!==generation)return leerSesionGuardada()?.usuario||null;
    if(token&&obtenerTokenSara()!==token)return leerSesionGuardada()?.usuario||null;
    save(data,token||data.token);
    return data.usuario;
  }catch(error){
    if(error.status===401&&revision===generation){invalidarSesionSara();return null;}
    throw error;
  }
}
