import {invalidarSesionSara,obtenerTokenSara,restaurarSesionSara} from "../../../shared/services/sesionSara";

const baseUrl=import.meta.env.VITE_SUPABASE_URL;
const publicKey=import.meta.env.VITE_SUPABASE_ANON_KEY;
export async function consultarChiller(horas,signal) {
  const token=obtenerTokenSara();
  if(!token){invalidarSesionSara();const error=new Error("La sesión de Sara requiere iniciar sesión.");error.status=401;throw error;}
  const response=await fetch(baseUrl+"/functions/v1/chiller-monitor?horas="+horas,{
    signal,headers:{apikey:publicKey,"Content-Type":"application/json","x-sara-session":token},
  });
  let data;try{data=await response.json();}catch{data=null;}
  if(!response.ok||!data?.success){
    if(response.status===401&&obtenerTokenSara()===token)invalidarSesionSara();
    if(response.status===403)await restaurarSesionSara(signal).catch(()=>{});
    const error=new Error(data?.error||"No se pudo consultar el Chiller.");error.status=response.status;throw error;
  }
  return data;
}
