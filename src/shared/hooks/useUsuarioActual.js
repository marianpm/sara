import {useEffect,useState} from "react";
import {cerrarSesionSara,leerSesionGuardada,restaurarSesionSara,SARA_SESSION_EVENT} from "../services/sesionSara";

export function useUsuarioActual() {
  const [usuarioActual,setUser]=useState(null);
  const [cargandoSesion,setLoading]=useState(true);
  const [errorSesion,setError]=useState(null);
  useEffect(()=>{
    let active=true,revision=0,busy=false,lastCheck=0;
    const controller=new AbortController();
    async function refresh(){
      if(busy||!active)return;
      busy=true;const current=revision;
      try{
        const user=await restaurarSesionSara(controller.signal);
        if(active&&current===revision){setUser(user);setError(null);}
      }catch(error){
        if(active&&error.name!=="AbortError"&&current===revision)setError(error.message);
      }finally{
        busy=false;lastCheck=Date.now();
        if(active)setLoading(false);
      }
    }
    const changed=()=>{revision++;setUser(leerSesionGuardada()?.usuario||null);setLoading(false);setError(null);};
    const storage=event=>{if(event.key?.startsWith("sara.sesion."))void refresh();};
    const visible=()=>{if(!document.hidden&&Date.now()-lastCheck>300000)void refresh();};
    window.addEventListener(SARA_SESSION_EVENT,changed);
    window.addEventListener("storage",storage);
    document.addEventListener("visibilitychange",visible);
    void refresh();
    return()=>{active=false;controller.abort();window.removeEventListener(SARA_SESSION_EVENT,changed);
      window.removeEventListener("storage",storage);document.removeEventListener("visibilitychange",visible);};
  },[]);
  const setUsuarioActual=user=>{if(user)setUser(user);else cerrarSesionSara();};
  return {usuarioActual,setUsuarioActual,cargandoSesion,errorSesion};
}
