"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home, ClipboardList, PlusCircle, BookOpen, BarChart2,
  Settings, LogOut, ClipboardCheck, ChevronLeft, Sun, Moon, X, CalendarCheck,
} from "lucide-react";
import { useConteoMiDia } from "@/hooks/use-conteo-mi-dia";
import { ROLES_MI_DIA } from "@/domain/tickets/pendientes-rules";
import { useTheme } from "next-themes";
import { cn } from "@/lib/utils";
import { useAuthStore, type Role } from "@/stores/auth";
import { signOutUser } from "@/lib/auth-actions";
import { isAdminRole, ROLES_DASHBOARD } from "@/types/user";
import { usePermiso } from "@/hooks/use-permiso";
import { useMarca } from "@/hooks/use-marca";
import { urlLogoMarca } from "@/domain/admin/marca-rules";
import type { Marca } from "@/domain/admin/marca";

interface NavItem {
  label: string;
  href: string;
  icon: React.ElementType;
  exact?: boolean;
  roles?: Role[]; // undefined = visible para todos los roles
}

const ROLES_SIN_SOLO_RESUMEN: Role[] = ["solicitante", "gerente_area", "gerente_sitios", "mesa_control", "abogado", "gerente_juridico", "admin"];

const NAV_ITEMS: NavItem[] = [
  { label: "Inicio",              href: "/",              icon: Home,          exact: true, roles: ROLES_SIN_SOLO_RESUMEN },
  { label: "Mi día",              href: "/mi-dia",         icon: CalendarCheck, roles: ROLES_MI_DIA },
  { label: "Dashboard",           href: "/dashboard",      icon: BarChart2,    roles: ROLES_DASHBOARD },
  { label: "Tickets",             href: "/tickets",        icon: ClipboardList, roles: ROLES_SIN_SOLO_RESUMEN },
  { label: "Nuevo ticket",        href: "/tickets/nuevo",  icon: PlusCircle,   roles: ROLES_SIN_SOLO_RESUMEN },
  { label: "Pre-Cierre / Cierre",       href: "/pre-cierre",     icon: ClipboardCheck, roles: ["jefe_zona", "sitios"] },
  { label: "Catalogo de servicios", href: "/catalogo",     icon: BookOpen,     roles: ["mesa_control", "abogado", "gerente_juridico", "admin"] },
];

/*
 * "Tickets" (/tickets) y "Nuevo ticket" (/tickets/nuevo) comparten prefijo, asi
 * que hay que elegir solo UNA coincidencia por pathname (la mas especifica),
 * si no ambas quedan iluminadas a la vez en /tickets/nuevo.
 */
function pickActiveHref(pathname: string, candidates: { href: string; exact?: boolean }[]): string | null {
  let best: string | null = null;
  for (const { href, exact } of candidates) {
    const matches = exact ? pathname === href : pathname === href || pathname.startsWith(href + "/");
    if (matches && (best === null || href.length > best.length)) best = href;
  }
  return best;
}

// Versiones claras del logo: el sidebar es oscuro en ambos temas. Colapsado solo cabe el emblema.
// <img> y no next/image: el logo puede venir de Storage (subido por el admin) y no hay nada que optimizar.
function LogoEpl({ marca, compacto }: { marca: Marca; compacto?: boolean }) {
  return compacto ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={urlLogoMarca(marca, "emblemaClaro")} alt={marca.nombreEmpresa} className="h-8 w-8 object-contain" />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={urlLogoMarca(marca, "logoClaro")} alt={marca.nombreEmpresa} className="h-9 w-auto shrink-0 object-contain" />
  );
}

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({ mobileOpen, onCloseMobile }: SidebarProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);
  const [mounted, setMounted] = useState(false);
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();
  const { role, nombre } = useAuthStore();
  const puedeUsuarios = usePermiso("gestionar_usuarios");
  const puedeMantenimiento = usePermiso("usar_mantenimiento");
  const puedeAdministrar = usePermiso("administrar_sistema");
  const puedeConfigurar = puedeUsuarios || puedeMantenimiento || puedeAdministrar;
  const { marca } = useMarca();
  const conteoMiDia = useConteoMiDia();

  useEffect(() => {
    setMounted(true);
    const stored = localStorage.getItem("sidebar-collapsed");
    if (stored !== null) setCollapsed(stored === "true");

    // El "colapsado a solo iconos" es una preferencia de escritorio — en el
    // drawer movil siempre se ve expandido, sin importar esta preferencia
    // (ver `effectiveCollapsed` abajo).
    const mq = window.matchMedia("(min-width: 768px)");
    setIsDesktop(mq.matches);
    const handler = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  const toggle = () =>
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem("sidebar-collapsed", String(next));
      return next;
    });

  const effectiveCollapsed = mounted && isDesktop && collapsed;

  const visibleItems = NAV_ITEMS.filter((item) => !item.roles || item.roles.includes(role));

  const activeHref = pickActiveHref(pathname, [
    ...visibleItems.map(({ href, exact }) => ({ href, exact })),
    { href: "/configuracion" },
  ]);

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 md:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex flex-col bg-sidebar text-sidebar-foreground w-64",
          "transition-transform duration-200 ease-in-out",
          "md:static md:translate-x-0 md:transition-[width] md:overflow-hidden",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
          effectiveCollapsed ? "md:w-[56px]" : "md:w-64"
        )}
      >
        {/* Brand */}
        <div className="flex h-14 shrink-0 items-center border-b border-sidebar-border">
          {effectiveCollapsed ? (
            <button onClick={toggle} title="Expandir" className="mx-auto rounded-md hover:opacity-80 transition-opacity">
              <LogoEpl marca={marca} compacto />
            </button>
          ) : (
            <div className="flex w-full items-center gap-2 px-4">
              <LogoEpl marca={marca} />
              <span className="font-display text-[17px] font-semibold tracking-tight">{marca.marcaLogin1}{marca.marcaLogin2 && <> <span className="italic text-accent-light">{marca.marcaLogin2}</span></>}</span>
              <button onClick={toggle} title="Colapsar"
                className="ml-auto hidden md:flex h-6 w-6 shrink-0 items-center justify-center rounded-md hover:bg-sidebar-hover transition-colors"
              >
                <ChevronLeft className="h-3 w-3" />
              </button>
              <button onClick={onCloseMobile} title="Cerrar menu"
                className="ml-auto flex md:hidden h-7 w-7 shrink-0 items-center justify-center rounded-md hover:bg-sidebar-hover transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        {/* Nav */}
        <nav className={cn("flex-1 py-3 space-y-0.5 overflow-y-auto transition-[padding] duration-200", effectiveCollapsed ? "px-1.5" : "px-2.5")}>
          {visibleItems.map((item) => {
            const active = item.href === activeHref;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                title={item.label}
                onClick={onCloseMobile}
                className={cn(
                  "flex items-center rounded-lg text-[13px] font-medium transition-colors duration-100",
                  effectiveCollapsed ? "justify-center p-2.5" : "gap-3 px-3 py-2.5",
                  "relative",
                  active
                    ? "bg-sidebar-hover text-white before:absolute before:left-0 before:top-1.5 before:bottom-1.5 before:w-[2px] before:rounded-full before:bg-accent"
                    : "hover:bg-sidebar-hover hover:text-white"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!effectiveCollapsed && <span className="truncate">{item.label}</span>}
                {item.href === "/mi-dia" && conteoMiDia > 0 && (
                  <span
                    aria-label={`${conteoMiDia} pendientes`}
                    className={cn(
                      "rounded-full bg-danger px-1.5 text-[11px] font-semibold leading-5 text-danger-foreground tabular-nums",
                      effectiveCollapsed ? "absolute right-1 top-1 min-w-4 text-center leading-4" : "ml-auto"
                    )}
                  >
                    {conteoMiDia > 99 ? "99+" : conteoMiDia}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Bottom */}
        <div className={cn("space-y-0.5 border-t border-sidebar-border py-3 transition-[padding] duration-200", effectiveCollapsed ? "px-1.5" : "px-2.5")}>
          {(isAdminRole(role) || puedeConfigurar) && (
            <Link
              href="/configuracion"
              title="Configuracion"
              onClick={onCloseMobile}
              className={cn(
                "flex items-center rounded-lg text-[13px] font-medium hover:bg-sidebar-hover transition-colors duration-100",
                effectiveCollapsed ? "justify-center p-2.5" : "gap-3 px-3 py-2",
                activeHref === "/configuracion" && "bg-sidebar-hover"
              )}
            >
              <Settings className="h-4 w-4 shrink-0" />
              {!effectiveCollapsed && <span>Configuracion</span>}
            </Link>
          )}

          <button
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            title={mounted && theme === "dark" ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
            className={cn(
              "w-full flex items-center rounded-lg text-[13px] font-medium hover:bg-sidebar-hover transition-colors duration-100",
              effectiveCollapsed ? "justify-center p-2.5" : "gap-3 px-3 py-2"
            )}
          >
            {mounted && theme === "dark"
              ? <Sun className="h-4 w-4 shrink-0" />
              : <Moon className="h-4 w-4 shrink-0" />}
            {!effectiveCollapsed && <span>{mounted && theme === "dark" ? "Modo claro" : "Modo oscuro"}</span>}
          </button>

          {!effectiveCollapsed && (
            <div className="px-3 py-1.5 text-[11px] uppercase tracking-[0.12em] truncate">{nombre}</div>
          )}

          <button
            onClick={() => signOutUser()}
            title="Cerrar sesion"
            className={cn(
              "w-full flex items-center rounded-lg text-[13px] font-medium hover:bg-danger/20 hover:text-danger-hover transition-colors duration-100",
              effectiveCollapsed ? "justify-center p-2.5" : "gap-3 px-3 py-2"
            )}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!effectiveCollapsed && <span>Cerrar sesion</span>}
          </button>
        </div>
      </aside>
    </>
  );
}
