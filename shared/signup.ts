/** Ficha de inscrição: opções e texto do termo (mesmo modelo do formulário do Google usado até 2026). */

export const AREAS = ["Administrativo", "Comercial/Vendas", "Compras", "Controladoria", "Finanças", "Gestão de Pessoas", "Jurídico", "Logística", "Marketing", "Operações/Produção", "Qualidade", "Tecnologia da Informação"];
export const CARGOS = ["Sócio-Diretor", "Diretor", "Gerente", "Coordenador", "Supervisor", "Analista", "Assistente/Auxiliar"];

export const TERMO_TITULO = "Autorização para Uso de Imagem e Tratamento de Dados Pessoais";
export const TERMO_TEXTO = [
  "Autorizo o Cegente a usar minha imagem e voz, captadas em fotos e vídeos durante os encontros, em materiais institucionais e de divulgação, sem fins de venda da imagem e sem limite de prazo.",
  "Autorizo também o tratamento dos meus dados pessoais informados nesta ficha para fins de inscrição, emissão de crachá e certificado, comunicação sobre a formação e envio de novidades do Cegente, conforme a Lei Geral de Proteção de Dados (Lei 13.709/2018).",
  "Posso pedir a qualquer momento a consulta, correção ou exclusão dos meus dados pelos canais de atendimento do Cegente.",
];

export const onlyDigits = (s: string) => s.replace(/\D/g, "");

export function cpfValid(raw: string) {
  const c = onlyDigits(raw);
  if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false;
  const dv = (n: number) => {
    let s = 0;
    for (let i = 0; i < n; i++) s += Number(c[i]) * (n + 1 - i);
    const r = (s * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return dv(9) === Number(c[9]) && dv(10) === Number(c[10]);
}

export const cpfFormat = (raw: string) => {
  const c = onlyDigits(raw).slice(0, 11);
  return c.replace(/^(\d{3})(\d)/, "$1.$2").replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3").replace(/\.(\d{3})(\d)/, ".$1-$2");
};

/** Chave para comparar nomes de empresa digitados de jeitos diferentes. */
export function companyKey(name: string) {
  return name
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toUpperCase().replace(/&/g, " ").replace(/[^A-Z0-9 ]+/g, " ")
    .replace(/\b(LTDA|EIRELI|ME|EPP|S ?A|CIA)\b/g, " ")
    .split(/\s+/).filter((t) => t && !["DE", "DO", "DA", "DOS", "DAS", "E"].includes(t)).join(" ");
}
