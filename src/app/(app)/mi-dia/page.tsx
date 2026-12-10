"use client";

import { useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useTickets } from "@/hooks/use-tickets";
import { useNotificaciones } from "@/hooks/use-notificaciones";
import { useAuthStore } from "@/stores/auth";
import { ABOGADOS, partesAbogado } from "@/lib/data/abogados";
import { cn } from "@/lib/utils";
import {
  avisosSinLeer, ETIQUETA_MOTIVO, gruposParaAdmin, pendientesDePersona, puedeVerMiDia,
  type MotivoPendiente, type Pendiente,
} from "@/domain/tickets/pendientes-rules";

const MOTIVO_URGENTE: MotivoPendiente[] = ["sla_vencido", "sin_asignar"];

function ListaPendientes({ pendientes }: { pendientes: Pendiente[] }) {
  return (
    <ul className="max-h-[28rem] divide-y divide-border overflow-y-auto rounded-lg border border-border bg-card">
      {pendientes.map(({ ticket, motivos }) => (
        <li key={ticket.id}>
          <Link href={`/tickets/${ticket.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 hover:bg-foreground/5">
            <span className="font-medium tabular-nums">{ticket.folio}</span>
            <span className="min-w-0 flex-1 basis-56 text-sm">
              <span className="block">{ticket.solicitanteNombre}</span>
              <span className="block text-muted">{ticket.estatus}{ticket.abogadoAsignadoId ? ` · ${partesAbogado(ticket.abogadoAsignadoId).nombre}` : ""}</span>
            </span>
            <span className="flex flex-wrap gap-1.5">
              {motivos.map((m) => (
                <span
                  key={m}
                  className={cn(
                    "rounded-full px-2.5 py-0.5 text-xs font-medium",
                    MOTIVO_URGENTE.includes(m) ? "bg-danger/10 text-danger" : "border border-border text-foreground",
                  )}
                >
                  {ETIQUETA_MOTIVO[m]}
                </span>
              ))}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Vacio() {
  return <p className="rounded-lg border border-dashed border-border px-4 py-6 text-sm text-muted">Sin pendientes.</p>;
}

export default function MiDiaPage() {
  const router = useRouter();
  const role = useAuthStore((s) => s.role);
  const uid = useAuthStore((s) => s.uid);
  const abogadoId = useAuthStore((s) => s.abogadoId);
  const autorizado = puedeVerMiDia(role);
  const { tickets, loading } = useTickets();
  const { notificaciones } = useNotificaciones();

  useEffect(() => {
    if (!autorizado) router.replace("/");
  }, [autorizado, router]);

  const esAdmin = role === "admin";
  const propios = useMemo(
    () => (esAdmin || !uid ? [] : pendientesDePersona(tickets, { role, abogadoId }, avisosSinLeer(notificaciones, uid))),
    [esAdmin, tickets, role, abogadoId, notificaciones, uid],
  );
  const grupos = useMemo(
    () => (esAdmin ? gruposParaAdmin(tickets, ABOGADOS.map((a) => ({ id: a.id, nombre: a.nombre, puesto: a.puesto }))) : []),
    [esAdmin, tickets],
  );

  if (!autorizado) return null;

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6">
      <div>
        <h1 className="page-rule text-3xl font-semibold">Mi día</h1>
        <p className="text-sm mt-1 text-muted">
          {esAdmin
            ? "Lo que está pendiente para cada persona del área Legal."
            : "Los tickets que esperan algo de ti, los más urgentes primero."}
        </p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-40">
          <Loader2 className="h-5 w-5 animate-spin text-muted" />
        </div>
      ) : esAdmin ? (
        <div className="space-y-8">
          {grupos.map((g) => (
            <section key={g.clave} className="space-y-3">
              <div className="flex flex-wrap items-baseline gap-x-3">
                <h2 className="text-lg font-semibold">{g.titulo}</h2>
                {g.subtitulo && <span className="text-sm text-muted">{g.subtitulo}</span>}
                <span className="text-sm tabular-nums text-muted">{g.pendientes.length} pendiente{g.pendientes.length === 1 ? "" : "s"}</span>
              </div>
              {g.pendientes.length === 0 ? <Vacio /> : <ListaPendientes pendientes={g.pendientes} />}
            </section>
          ))}
        </div>
      ) : propios.length === 0 ? (
        <Vacio />
      ) : (
        <ListaPendientes pendientes={propios} />
      )}
    </div>
  );
}
