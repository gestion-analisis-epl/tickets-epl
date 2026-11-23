"use client";

import { useMemo, useState } from "react";
import { Loader2, RotateCcw, ShieldAlert, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Campo } from "@/components/forms/campo";
import { ConfirmarCambio } from "./confirmar-cambio";
import { usePermiso } from "@/hooks/use-permiso";
import { useMarca } from "@/hooks/use-marca";
import { guardarMarca, subirLogoMarca } from "@/lib/admin-api";
import { diferencias } from "@/domain/admin/auditoria-rules";
import {
  CAMPOS_LOGO_MARCA, CAMPOS_TEXTO_MARCA, ESPEC_MARCA, ETIQUETA_LOGO, MARCA_POR_DEFECTO, MAX_BYTES_LOGO,
  type CampoLogoMarca, type CampoTextoMarca, type Marca,
} from "@/domain/admin/marca";
import { urlLogoMarca, validarArchivoLogo, validarMarca } from "@/domain/admin/marca-rules";
import { cambioVisibleMarca } from "@/domain/admin/marca-presentacion";

const GRUPOS: { titulo: string; descripcion: string; campos: CampoTextoMarca[] }[] = [
  {
    titulo: "Pestana del navegador y nombre del sistema",
    descripcion: "Lo que se ve en la pestana del navegador y como se llama el sistema.",
    campos: ["nombreSistema", "nombreEmpresa", "descripcion"],
  },
  {
    titulo: "Nombre en el menu y en el inicio de sesion",
    descripcion: "El nombre que aparece junto al logo en el menu lateral y arriba a la izquierda del inicio de sesion.",
    campos: ["marcaLogin1", "marcaLogin2"],
  },
  {
    titulo: "Pantalla de inicio de sesion",
    descripcion: "Los textos que ven las personas antes de entrar.",
    campos: ["loginEtiqueta", "loginTitular1", "loginTitular2", "loginTitular3", "loginTexto", "loginBienvenida"],
  },
];

export function PersonalizarPanel() {
  const permitido = usePermiso("administrar_sistema");
  const { marca: guardada, version, cargada } = useMarca();
  const [borrador, setBorrador] = useState<Partial<Marca>>({});
  const [subiendo, setSubiendo] = useState<CampoLogoMarca | null>(null);
  const [errorLogo, setErrorLogo] = useState<Partial<Record<CampoLogoMarca, string>>>({});
  const [revisando, setRevisando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [errorGuardar, setErrorGuardar] = useState<string | null>(null);
  const [guardadoOk, setGuardadoOk] = useState(false);

  // Lo que se ve: lo guardado con lo editado encima. Se recalcula al llegar una version nueva.
  const actual: Marca = useMemo(() => ({ ...guardada, ...borrador }), [guardada, borrador]);
  const cambios = useMemo(() => {
    const solo: Partial<Marca> = {};
    for (const campo of [...CAMPOS_TEXTO_MARCA, ...CAMPOS_LOGO_MARCA]) {
      if (actual[campo] !== guardada[campo]) solo[campo] = actual[campo];
    }
    return solo;
  }, [actual, guardada]);
  const visibles = useMemo(() => diferencias({ ...guardada }, { ...actual }).map(cambioVisibleMarca), [guardada, actual]);

  const errores = useMemo(() => {
    const out: Partial<Record<CampoTextoMarca, string>> = {};
    for (const campo of CAMPOS_TEXTO_MARCA) {
      const r = validarMarca({ [campo]: actual[campo] });
      if (!r.ok) out[campo] = r.error;
    }
    return out;
  }, [actual]);
  const hayErrores = Object.keys(errores).length > 0;

  if (!permitido) {
    return (
      <div className="flex max-w-lg flex-col items-center justify-center gap-2 rounded-lg border border-border bg-card p-10 text-center">
        <ShieldAlert className="h-6 w-6 text-danger" />
        <p className="text-sm font-medium">Solo un administrador puede personalizar el sistema.</p>
      </div>
    );
  }

  function cambiarTexto(campo: CampoTextoMarca, valor: string) {
    setGuardadoOk(false);
    setBorrador((b) => ({ ...b, [campo]: valor }));
  }

  async function elegirLogo(campo: CampoLogoMarca, archivo: File | undefined) {
    if (!archivo) return;
    setGuardadoOk(false);
    const problema = validarArchivoLogo(archivo.type, archivo.size);
    if (problema) {
      setErrorLogo((e) => ({ ...e, [campo]: problema }));
      return;
    }
    setErrorLogo((e) => ({ ...e, [campo]: undefined }));
    setSubiendo(campo);
    try {
      const ruta = await subirLogoMarca(campo, archivo);
      setBorrador((b) => ({ ...b, [campo]: ruta }));
    } catch (err) {
      setErrorLogo((e) => ({ ...e, [campo]: err instanceof Error ? err.message : "No se pudo subir la imagen." }));
    } finally {
      setSubiendo(null);
    }
  }

  function volverALosOriginales() {
    setGuardadoOk(false);
    setBorrador({ ...MARCA_POR_DEFECTO });
  }

  async function confirmar() {
    setGuardando(true);
    setErrorGuardar(null);
    try {
      await guardarMarca(cambios, version);
      setBorrador({});
      setRevisando(false);
      setGuardadoOk(true);
    } catch (err) {
      setErrorGuardar(err instanceof Error ? err.message : "No se pudo guardar.");
    } finally {
      setGuardando(false);
    }
  }

  const sinCambios = visibles.length === 0;

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="space-y-6">
        <p className="text-sm text-muted">
          Cambia los textos y los logos del sistema. Nada se guarda hasta que revises los cambios y los confirmes, y siempre se pueden deshacer.
        </p>

        {!cargada && <p className="flex items-center gap-2 text-sm text-muted"><Loader2 className="h-4 w-4 animate-spin" /> Cargando los valores actuales...</p>}

        <section className="section-card space-y-4 p-6">
          <div>
            <h2 className="section-title">Logos</h2>
            <p className="mt-1 text-sm text-muted">Acepta imagenes PNG, JPG o WebP de hasta {MAX_BYTES_LOGO / 1024 / 1024} MB. El logo anterior no se borra.</p>
          </div>
          <div className="grid gap-6 sm:grid-cols-2">
            {CAMPOS_LOGO_MARCA.map((campo) => (
              <div key={campo} className="min-w-0">
                <p className="field-label">{ETIQUETA_LOGO[campo].etiqueta}</p>
                <div className="flex h-24 items-center justify-center rounded-md bg-sidebar p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={urlLogoMarca(actual, campo)} alt={`Vista previa: ${ETIQUETA_LOGO[campo].etiqueta}`} className="max-h-full max-w-full object-contain" />
                </div>
                <p className="mt-1.5 text-xs text-muted">{ETIQUETA_LOGO[campo].ayuda}</p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <label className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-md border border-border px-3 text-[13px] font-semibold hover:bg-surface focus-within:ring-2 focus-within:ring-ring">
                    {subiendo === campo ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                    {subiendo === campo ? "Subiendo..." : "Elegir otra imagen"}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="sr-only"
                      disabled={subiendo !== null}
                      onChange={(e) => { void elegirLogo(campo, e.target.files?.[0]); e.target.value = ""; }}
                    />
                  </label>
                  {actual[campo] && (
                    <Button type="button" variant="ghost" size="sm" onClick={() => { setGuardadoOk(false); setBorrador((b) => ({ ...b, [campo]: "" })); }}>
                      Usar la imagen original
                    </Button>
                  )}
                </div>
                {errorLogo[campo] && <p role="alert" className="mt-1.5 text-sm font-semibold text-danger">{errorLogo[campo]}</p>}
              </div>
            ))}
          </div>
        </section>

        {GRUPOS.map((grupo) => (
          <section key={grupo.titulo} className="section-card space-y-4 p-6">
            <div>
              <h2 className="section-title">{grupo.titulo}</h2>
              <p className="mt-1 text-sm text-muted">{grupo.descripcion}</p>
            </div>
            <div className="grid gap-4">
              {grupo.campos.map((campo) => {
                const espec = ESPEC_MARCA[campo];
                const largo = actual[campo].length;
                return (
                  <Campo key={campo} id={`marca-${campo}`} etiqueta={espec.etiqueta} obligatorio={espec.obligatorio} ayuda={`${espec.ayuda} (${largo} de ${espec.max} caracteres)`} error={errores[campo]}>
                    {espec.max > 70 ? (
                      <textarea id={`marca-${campo}`} className="field w-full" rows={3} value={actual[campo]} aria-invalid={!!errores[campo]} onChange={(e) => cambiarTexto(campo, e.target.value)} />
                    ) : (
                      <input id={`marca-${campo}`} type="text" className="field w-full" value={actual[campo]} aria-invalid={!!errores[campo]} onChange={(e) => cambiarTexto(campo, e.target.value)} />
                    )}
                  </Campo>
                );
              })}
            </div>
          </section>
        ))}

        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="primary" disabled={sinCambios || hayErrores || subiendo !== null} onClick={() => { setErrorGuardar(null); setRevisando(true); }}>
            Revisar cambios{!sinCambios && ` (${visibles.length})`}
          </Button>
          <Button type="button" variant="outline" onClick={volverALosOriginales}>
            <RotateCcw className="h-4 w-4" /> Volver a los valores originales
          </Button>
          {!sinCambios && <Button type="button" variant="ghost" onClick={() => setBorrador({})}>Descartar lo que escribi</Button>}
          {hayErrores && <p className="text-sm font-semibold text-danger">Corrige los campos marcados para poder continuar.</p>}
          {guardadoOk && <p role="status" className="text-sm font-semibold text-success">Los cambios se guardaron.</p>}
        </div>
      </div>

      <VistaPrevia marca={actual} />

      <ConfirmarCambio
        abierto={revisando}
        guardando={guardando}
        error={errorGuardar}
        titulo="Revisa antes de guardar"
        textoConfirmar="Si, guardar cambios"
        cambios={visibles}
        onVolver={() => setRevisando(false)}
        onConfirmar={() => void confirmar()}
      />
    </div>
  );
}

// Una maqueta del menu y del inicio de sesion, con los mismos textos y logos que se van a guardar.
function VistaPrevia({ marca }: { marca: Marca }) {
  return (
    <aside className="space-y-4 xl:sticky xl:top-4 xl:self-start" aria-label="Vista previa">
      <p className="text-sm font-semibold">Asi se vera</p>

      <div className="overflow-hidden rounded-md border border-border">
        <div className="flex h-14 items-center gap-2 bg-sidebar px-4 text-sidebar-foreground">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={urlLogoMarca(marca, "logoClaro")} alt="" className="h-9 w-auto shrink-0 object-contain" />
          <span className="font-display text-[17px] font-semibold tracking-tight">
            {marca.marcaLogin1}{marca.marcaLogin2 && <> <span className="italic text-accent-light">{marca.marcaLogin2}</span></>}
          </span>
        </div>
        <p className="border-t border-border px-3 py-1.5 text-xs text-muted">Menu lateral</p>
      </div>

      <div className="overflow-hidden rounded-md border border-border">
        <div className="space-y-3 bg-sidebar p-5 text-sidebar-foreground">
          <span className="font-display text-base font-semibold">
            {marca.marcaLogin1}{marca.marcaLogin2 && <> <span className="italic text-accent-light">{marca.marcaLogin2}</span></>}
          </span>
          {marca.loginEtiqueta && <p className="text-[10px] uppercase tracking-[0.3em] text-accent-light">{marca.loginEtiqueta}</p>}
          <p className="font-display text-2xl font-semibold leading-tight text-white">
            {marca.loginTitular1}<span className="italic text-accent-light">{marca.loginTitular2}</span>{marca.loginTitular3}
          </p>
          {marca.loginTexto && <p className="text-xs leading-relaxed">{marca.loginTexto}</p>}
          <p className="text-[11px]">{marca.nombreEmpresa}</p>
        </div>
        <div className="space-y-1 bg-card p-5">
          <p className="font-display text-xl font-semibold">{marca.loginBienvenida}</p>
          <p className="text-xs text-muted">Inicia sesion para continuar con {marca.nombreSistema}.</p>
        </div>
        <p className="border-t border-border px-3 py-1.5 text-xs text-muted">Inicio de sesion</p>
      </div>

      <div className="rounded-md border border-border bg-surface px-3 py-2">
        <p className="text-xs text-muted">Pestana del navegador</p>
        <p className="truncate text-sm font-semibold">{marca.nombreSistema}</p>
      </div>
    </aside>
  );
}
