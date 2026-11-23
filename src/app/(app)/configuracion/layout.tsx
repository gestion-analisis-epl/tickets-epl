"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { usePermiso } from "@/hooks/use-permiso";

const TABS = [
  { label: "Usuarios", href: "/configuracion", soloAdministrador: false },
  { label: "Personalizar", href: "/configuracion/personalizar", soloAdministrador: true },
  { label: "Listas", href: "/configuracion/listas", soloAdministrador: true },
  { label: "Campos del formulario", href: "/configuracion/campos", soloAdministrador: true },
  { label: "Historial de cambios", href: "/configuracion/historial", soloAdministrador: true },
  { label: "Estilos", href: "/configuracion/estilos", soloAdministrador: false },
  { label: "Mantenimiento", href: "/configuracion/mantenimiento", soloAdministrador: false },
];

export default function ConfiguracionLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const puedeAdministrar = usePermiso("administrar_sistema");
  const tabs = TABS.filter((t) => !t.soloAdministrador || puedeAdministrar);

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6">
      <div>
        <h1 className="page-rule text-3xl font-semibold">Configuracion</h1>
        <p className="text-sm mt-1 text-muted">Gestion de usuarios, roles y del sistema en general.</p>
      </div>

      <div className="flex gap-1 border-b border-border">
        {tabs.map((tab) => {
          const active = pathname === tab.href;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={cn(
                "px-3 py-2 text-sm font-medium border-b-2 -mb-px transition-colors",
                active ? "border-primary text-primary" : "border-transparent text-muted hover:text-foreground"
              )}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>

      {children}
    </div>
  );
}
