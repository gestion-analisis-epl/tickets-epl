"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Scale, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { signInWithGoogle, AuthActionError } from "@/lib/auth-actions";
import { useMarca } from "@/hooks/use-marca";

export default function LoginPage() {
  const router = useRouter();
  const { marca } = useMarca();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleGoogle() {
    setError(null);
    setLoading(true);
    try {
      await signInWithGoogle();
      router.push("/");
    } catch (err) {
      setError(err instanceof AuthActionError ? err.message : "No se pudo iniciar sesion. Intenta de nuevo.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-[1.1fr_1fr] bg-background">
      <aside className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-sidebar text-sidebar-foreground p-14">
        <div className="absolute -right-24 -top-24 h-[28rem] w-[28rem] rounded-full border border-accent/30" />
        <div className="absolute -right-10 -top-10 h-[22rem] w-[22rem] rounded-full border border-accent/20" />
        <div className="relative flex items-center gap-2.5">
          <Scale className="h-6 w-6 text-accent-light" />
          <span className="font-display text-xl font-semibold">{marca.marcaLogin1}{marca.marcaLogin2 && <> <span className="italic text-accent-light">{marca.marcaLogin2}</span></>}</span>
        </div>
        <div className="relative max-w-md stagger">
          {marca.loginEtiqueta && <p className="text-[11px] uppercase tracking-[0.3em] text-accent-light">{marca.loginEtiqueta}</p>}
          <p className="font-display text-5xl leading-[1.05] font-semibold mt-4 text-white">
            {marca.loginTitular1}<span className="italic text-accent-light">{marca.loginTitular2}</span>{marca.loginTitular3}
          </p>
          {marca.loginTexto && <p className="mt-6 text-sm leading-relaxed">{marca.loginTexto}</p>}
        </div>
        <p className="relative text-xs">{marca.nombreEmpresa}</p>
      </aside>

      <div className="flex items-center justify-center px-6 py-12">
      <div className="w-full max-w-sm space-y-8 stagger">
        <div className="space-y-2">
          <Scale className="h-7 w-7 text-primary lg:hidden" />
          <h1 className="page-rule text-4xl font-semibold">{marca.loginBienvenida}</h1>
          <p className="text-sm text-muted pt-1">Inicia sesion para continuar con {marca.nombreSistema}.</p>
        </div>

        {error && (
          <div className="rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
            {error}
          </div>
        )}

        <div className="space-y-4">
          <Button variant="primary" className="w-full" onClick={handleGoogle} disabled={loading}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Continuar con Google
          </Button>
          <p className="text-xs text-center text-muted">
            Usa tu correo de la empresa (Google Workspace).
          </p>
        </div>
      </div>
      </div>
    </div>
  );
}
