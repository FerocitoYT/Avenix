"use client";
import {useLanguage} from "@/components/language-provider";

import React, { useState, useEffect } from "react";
import {
  User,
  Mail,
  Lock,
  Building,
  ShieldCheck,
  CheckCircle2,
  Save,
  KeyRound,
  LogOut,
  Smartphone,
  Globe,
} from "lucide-react";

export default function MiCuentaPage() {
  const {t}=useLanguage();
  const [profile,setProfile]=useState({name:"",email:"",companyName:"",taxId:"",address:"",city:"",postalCode:"",country:"",discordUsername:"",discordId:""});
  const [ready,setReady]=useState(false),[error,setError]=useState(""),[busy,setBusy]=useState(false);
  useEffect(()=>{let alive=true;fetch("/api/customer/account",{cache:"no-store"}).then(async r=>{const d=await r.json();if(!r.ok)throw Error(d.error);if(alive){setProfile(Object.fromEntries(Object.keys(profile).map(k=>[k,d.profile[k]??""])) as typeof profile);setReady(true)}}).catch(e=>{if(alive)setError(e.message)});return()=>{alive=false}},[]);

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const [savedSuccess, setSavedSuccess] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState(false);

  const handleSaveProfile=async(e:React.FormEvent)=>{e.preventDefault();setBusy(true);setError("");setSavedSuccess(false);try{const r=await fetch("/api/customer/account",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(profile)});const d=await r.json();if(!r.ok)throw Error(d.error);setSavedSuccess(true)}catch(e){setError(e instanceof Error?e.message:"Error guardando datos")}finally{setBusy(false)}};
  const handleUpdatePassword=async(e:React.FormEvent)=>{e.preventDefault();setError("");setPasswordSuccess(false);if(passwordForm.newPassword!==passwordForm.confirmPassword){setError("Las contraseñas no coinciden");return;}setBusy(true);try{const r=await fetch("/api/customer/account",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(passwordForm)});const d=await r.json();if(!r.ok)throw Error(d.error);setPasswordSuccess(true);setPasswordForm({currentPassword:"",newPassword:"",confirmPassword:""})}catch(e){setError(e instanceof Error?e.message:"Error cambiando contraseña")}finally{setBusy(false)}};
  if(!ready)return <div className="p-8 text-slate-300">{error||"Cargando datos reales de tu cuenta…"}</div>;
  return (
    <div className="p-6 md:p-10 space-y-8 max-w-5xl mx-auto">
      <a href="/dashboard/seguridad" className="block rounded-xl border border-indigo-500/40 bg-indigo-950/30 p-4 font-semibold text-indigo-200">Axyon Security Center →</a>
      {/* Header */}
      <div className="pb-6 border-b border-slate-800">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white font-display">
          Configuración de la Cuenta
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          Administra tus datos de contacto, facturación oficial, contraseña y seguridad.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-700 bg-[#111827] p-5 space-y-3"><h2 className="font-semibold">{t("Cuenta de Discord","Discord account")}</h2><p className="text-sm text-slate-400">{profile.discordId?t("Discord vinculado correctamente.","Discord linked successfully."):t("Vincula tu identidad de Discord para verificar la propiedad de servidores y transferir backups.","Link your Discord identity to verify server ownership and transfer backups.")}</p>{!profile.discordId&&<a href="/api/customer/account/discord" className="inline-flex rounded-xl bg-[#5865f2] px-4 py-2.5 text-sm font-semibold">{t("Vincular Discord","Link Discord")}</a>}<p className="text-xs text-slate-400">{t("La vinculación identifica tu cuenta de Discord. No solicita acceso a tus servidores ni permisos para añadirte a ellos.","Linking identifies your Discord account. It does not request access to your servers or permission to join them.")}</p>{typeof window!=="undefined"&&new URLSearchParams(window.location.search).has("discordLink")&&<p role="status" className="text-sm text-blue-300">{({success:t("Cuenta vinculada.","Account linked."),unavailable:t("La vinculación oficial aún no está configurada. Contacta con soporte.","Official account linking is not configured yet. Contact support."),session:t("La sesión de vinculación ha caducado o no coincide. Inicia sesión de nuevo y vuelve a intentarlo.","The linking session expired or does not match. Sign in again and retry."),host:t("Abre Axyon desde www.axyon.es, inicia sesión y vuelve a vincular Discord.","Open Axyon at www.axyon.es, sign in and link Discord again."),credentials:t("Discord ha rechazado las credenciales OAuth2. Revisa el Client Secret de la aplicación utilizada.","Discord rejected the OAuth2 credentials. Contact support."),grant:t("Discord ha rechazado el código de autorización. Comprueba la URL de redirección e inicia una nueva vinculación.","Discord rejected the authorization code. Start linking again."),denied:t("No se ha autorizado la vinculación.","Linking was not authorized."),discord:t("Discord no ha podido completar la autorización. Inténtalo de nuevo.","Discord could not complete authorization. Try again."),conflict:t("La identidad ya está vinculada o no se puede sustituir.","This identity is already linked or cannot be replaced."),error:t("No se pudo vincular Discord. Comprueba las credenciales y la URL de redirección.","Could not link Discord. Check authorization settings or contact support.")} as Record<string,string>)[new URLSearchParams(window.location.search).get("discordLink")||""]}</p>}</div>{error&&<p role="alert" className="text-red-400">{error}</p>}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Profile & Billing Data */}
        <div className="lg:col-span-2 space-y-8">
          {/* Personal & Billing Data */}
          <div className="p-6 sm:p-8 rounded-3xl bg-[#111827] border border-slate-800 space-y-5">
            <h2 className="text-base font-bold text-white font-display flex items-center gap-2">
              <User className="w-4 h-4 text-blue-400" />
              <span>Datos Personales y de Facturación (NIF/CIF)</span>
            </h2>

            {savedSuccess && (
              <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Datos fiscales y personales actualizados con éxito.</span>
              </div>
            )}

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Nombre o Razón Social
                  </label>
                  <input
                    type="text"
                    required
                    value={profile.name}
                    onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl bg-[#0B1220] border border-slate-800 text-white text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Correo Electrónico (Login)
                  </label>
                  <input
                    type="email"
                    required
                    disabled
                    value={profile.email}
                    className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 text-xs cursor-not-allowed"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    NIF / CIF / Documento Fiscal
                  </label>
                  <input
                    type="text"
                    value={profile.taxId}
                    onChange={(e) => setProfile({ ...profile, taxId: e.target.value })}
                    placeholder="Para facturas con IVA desglosado"
                    className="w-full px-4 py-2.5 rounded-xl bg-[#0B1220] border border-slate-800 text-white text-xs focus:outline-none focus:border-blue-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Usuario de Discord Vinculado
                  </label>
                  <input
                    type="text"
                    value={profile.discordUsername}
                    readOnly
                    className="w-full px-4 py-2.5 rounded-xl bg-[#0B1220] border border-slate-800 text-white text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Dirección de Facturación
                  </label>
                  <input
                    type="text"
                    value={profile.address}
                    onChange={(e) => setProfile({ ...profile, address: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl bg-[#0B1220] border border-slate-800 text-white text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Código Postal
                  </label>
                  <input
                    type="text"
                    value={profile.postalCode}
                    onChange={(e) => setProfile({ ...profile, postalCode: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl bg-[#0B1220] border border-slate-800 text-white text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-3">{(["companyName","city","country"] as const).map((k,i)=><label key={k} className="text-xs text-slate-300">{["Empresa","Ciudad","País"][i]}<input value={profile[k]} onChange={e=>setProfile({...profile,[k]:e.target.value})} className="block w-full mt-1 p-3 bg-[#0B1220] border border-slate-800 rounded-xl"/></label>)}</div>
              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={busy}
                  className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-all shadow-md shadow-blue-500/20"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Guardar cambios fiscales</span>
                </button>
              </div>
            </form>
          </div>

          {/* Change Password Form */}
          <div className="p-6 sm:p-8 rounded-3xl bg-[#111827] border border-slate-800 space-y-5">
            <h2 className="text-base font-bold text-white font-display flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-blue-400" />
              <span>Modificar Contraseña de Acceso</span>
            </h2>

            {passwordSuccess && (
              <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Contraseña actualizada correctamente.</span>
              </div>
            )}

            <form onSubmit={handleUpdatePassword} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Contraseña actual
                </label>
                <input
                  type="password"
                  required
                  value={passwordForm.currentPassword}
                  onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })}
                  placeholder="••••••••••••"
                  className="w-full px-4 py-2.5 rounded-xl bg-[#0B1220] border border-slate-800 text-white text-xs focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Nueva contraseña (mínimo 8 caracteres)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={passwordForm.newPassword}
                    onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                    placeholder="••••••••••••"
                    className="w-full px-4 py-2.5 rounded-xl bg-[#0B1220] border border-slate-800 text-white text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Confirmar nueva contraseña
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={passwordForm.confirmPassword}
                    onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                    placeholder="••••••••••••"
                    className="w-full px-4 py-2.5 rounded-xl bg-[#0B1220] border border-slate-800 text-white text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold border border-slate-700 transition-all"
                >
                  Actualizar contraseña
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Right Column: Sessions & Security Info */}
        <div className="space-y-6">
          <div className="p-6 rounded-3xl bg-[#111827] border border-slate-800 space-y-4">
            <h3 className="text-sm font-bold text-white font-display flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Seguridad de Sesión</span>
            </h3>

            <div className="space-y-3 text-xs">
              <div className="p-3.5 rounded-xl bg-[#0B1220] border border-slate-800 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-white">Navegador Actual</span>
                  <span className="text-[10px] text-emerald-400 font-bold">Activo</span>
                </div>
                <p className="text-[11px] text-slate-400">
                  Cookie de sesión segura HTTP-only con expiración en 7 días.
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-[#0B1220] border border-slate-800 space-y-1">
                <span className="font-semibold text-white block">Protección RGPD</span>
                <p className="text-[11px] text-slate-400">
                  Tus contraseñas están protegidas mediante hash con salt de 12 rondas con bcrypt. Nunca se guardan en texto claro.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
