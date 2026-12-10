"use client";

import { useMemo } from "react";
import { useTickets } from "@/hooks/use-tickets";
import { useNotificaciones } from "@/hooks/use-notificaciones";
import { useAuthStore } from "@/stores/auth";
import { ABOGADOS } from "@/lib/data/abogados";
import { avisosSinLeer, gruposParaAdmin, pendientesDePersona, puedeVerMiDia } from "@/domain/tickets/pendientes-rules";

// Cantidad de tickets distintos con algo pendiente (admin: de todas las personas). 0 si el rol no ve "Mi dia".
export function useConteoMiDia(): number {
  const role = useAuthStore((s) => s.role);
  const uid = useAuthStore((s) => s.uid);
  const abogadoId = useAuthStore((s) => s.abogadoId);
  const autorizado = puedeVerMiDia(role);
  const { tickets } = useTickets();
  const { notificaciones } = useNotificaciones();

  return useMemo(() => {
    if (!autorizado || !uid) return 0;
    if (role === "admin") {
      const ids = new Set<string>();
      for (const g of gruposParaAdmin(tickets, ABOGADOS.map((a) => ({ id: a.id, nombre: a.nombre, puesto: a.puesto })))) {
        for (const p of g.pendientes) ids.add(p.ticket.id);
      }
      return ids.size;
    }
    return pendientesDePersona(tickets, { role, abogadoId }, avisosSinLeer(notificaciones, uid)).length;
  }, [autorizado, uid, role, abogadoId, tickets, notificaciones]);
}
