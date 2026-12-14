/** Materiais guardados no Drive: biblioteca da formação e galeria da turma. */

export type MaterialKind = "cracha" | "certificado" | "fichario" | "apostila" | "apresentacao" | "carta" | "foto" | "outro";

export const MATERIAL_KINDS: { value: MaterialKind; label: string }[] = [
  { value: "cracha", label: "Crachá" },
  { value: "certificado", label: "Certificado" },
  { value: "fichario", label: "Fichário" },
  { value: "apostila", label: "Apostila" },
  { value: "apresentacao", label: "Apresentação" },
  { value: "carta", label: "Carta" },
  { value: "foto", label: "Fotos" },
  { value: "outro", label: "Outros" },
];

export const MATERIAL_LABEL = Object.fromEntries(MATERIAL_KINDS.map((k) => [k.value, k.label])) as Record<MaterialKind, string>;

/** Id do arquivo ou pasta a partir de um link do Drive (ou null se não for do Drive). */
export function driveId(url: string): string | null {
  const m = url.match(/\/(?:file\/d|folders|document\/d|presentation\/d|spreadsheets\/d)\/([\w-]{10,})/) ?? url.match(/[?&]id=([\w-]{10,})/);
  return m ? m[1] : null;
}

export function isDriveFolder(url: string) {
  return /\/folders\//.test(url);
}

/** Miniatura do Drive: só aparece para quem está logado numa conta com acesso ao arquivo. */
export function driveThumb(url: string, width = 640): string | null {
  const id = driveId(url);
  return id && !isDriveFolder(url) ? `https://drive.google.com/thumbnail?id=${id}&sz=w${width}` : null;
}

/** Qual tipo de material uma tarefa do checklist usa (para mostrar o atalho "ver modelo"). */
export function materialKindForTask(text: string): MaterialKind | null {
  const t = text.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  if (/pasta/.test(t) && !/fichario/.test(t)) return null;
  if (/cracha/.test(t)) return "cracha";
  if (/certificad/.test(t)) return "certificado";
  if (/fichario/.test(t)) return "fichario";
  if (/apostila|capa do material/.test(t)) return "apostila";
  if (/carta de agradecimento/.test(t)) return "carta";
  if (/apresentac/.test(t)) return "apresentacao";
  return null;
}
