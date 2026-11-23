// `existentes` debe incluir TODOS los ids, tambien los archivados: un id nunca se reutiliza.
export function siguienteId(existentes: string[]): string {
  const max = existentes.reduce((m, id) => {
    const n = Number(id.replace("JUR-C", ""));
    return Number.isFinite(n) && n > m ? n : m;
  }, 0);
  return `JUR-C${String(max + 1).padStart(3, "0")}`;
}
