/**
 * Checklists do Cegente, transcritos do documento "CheckList" do Vinicio (14/12/2026).
 * Cada formação tem tarefas da TURMA (preparação e encerramento) e de cada ENCONTRO.
 * Prazos em dias: negativos = antes, positivos = depois. Âncora "fim" conta do fim da turma.
 * Onde o documento não dá prazo (Drive, organização, Seminário do Agro), os dias são estimativa
 * e podem ser ajustados em Configurações.
 */

export type TplItem = { text: string; offsetDays: number; area: string; anchor?: "inicio" | "fim" };
export type ProductTemplate = { turma: TplItem[]; encontro: TplItem[] };

const sec = (area: string, offsetDays: number, texts: string[], anchor: "inicio" | "fim" = "inicio"): TplItem[] =>
  texts.map((text) => ({ text, offsetDays, area, anchor }));

const pastas = (nomes: string[]) => sec("Pastas no Drive", -45, nomes.map((n) => `Criar pasta ${n}`));

const organizar = (itens: string[]) => sec("Organizar as pastas", -40, itens);

const preOperacao = (comSala = true) =>
  sec("Pré-operação", -60, ["Alinhar datas (ver se não bate com outro evento)", ...(comSala ? ["Pré-reservar sala"] : []), "Agendar datas na agenda"]);

const reposicao: TplItem[] = [
  { text: "Mensagem para participantes da reposição (1 mês antes)", offsetDays: -30, area: "Reposição" },
  { text: "Mensagem para participantes da reposição (2 semanas antes)", offsetDays: -14, area: "Reposição" },
  { text: "Mensagem para participantes da reposição (1 semana antes)", offsetDays: -7, area: "Reposição" },
];

const finalCurso = (comReposicao: boolean) =>
  sec(
    "Final do curso",
    2,
    [
      "Verificar presença",
      "Emitir certificados",
      "Enviar certificados por e-mail",
      ...(comReposicao ? ["Atualizar lista de reposição"] : []),
      "Enviar mensagem para quem não tem o certificado com as datas do próximo ano",
    ],
    "fim",
  );

/** Encontro presencial padrão (GP, FL, Fórum). */
const encontroPresencial = (comAlmoco: boolean): TplItem[] => [
  ...sec("1 semana antes", -7, ["Mandar mensagem no grupo com enquete de confirmação"]),
  ...sec("3 dias antes", -3, ["Mandar material para a gráfica", "Pedido de bombons", "Enviar mensagem de confirmação no grupo"]),
  ...sec("2 dias antes", -2, ["Enviar mensagem individual para quem ainda não confirmou presença"]),
  ...sec("1 dia antes", -1, [
    "Separar material (canetas, folhas de anotação etc.)",
    "Verificar crachás de participantes, docente e staff",
    "Confirmar coffee (verificar quantidades)",
    "Confirmar sala",
    "Imprimir lista de presença e programa do dia",
    "Verificar e repor máquina de café",
    "Verificar material da gráfica",
  ]),
  ...sec("No dia · organizar a sala", 0, [
    "Distribuir canetas e folhas",
    "Organizar crachás e lista de presença",
    "Ligar máquina de café",
    "Encher jarras d'água",
    "Ligar projetores e ar-condicionado",
    "Espirrar cheirinho",
    "Colocar vídeo em loop e música",
    "Verificar pilhas, microfones e passador de slide",
    "Separar materiais de apoio (se houver)",
  ]),
  ...sec("No dia · durante", 0, [
    "Recepcionar participantes",
    "Distribuir material (se necessário)",
    "Fazer captação de imagem",
    "5 min antes do coffee, verificar se está tudo certo",
    "Dar ok para o palestrante liberar a turma",
    "Chamar todos para retornar",
    "Dar apoio ao palestrante e aos participantes",
  ]),
  ...(comAlmoco
    ? [
        ...sec("No dia · almoço", 0, ["Verificar máquina de café", "Recolher lixo", "Distribuir bombons", "Verificar bateria dos microfones"]),
        ...sec("No dia · retorno do almoço", 0, [
          "Auxiliar palestrante",
          "5 min antes do coffee da tarde, verificar se está tudo certo",
          "Dar ok para o palestrante liberar a turma (tarde)",
          "Chamar todos para retornar (tarde)",
        ]),
      ]
    : []),
  ...sec("Pós-encontro", 0, [
    "Recolher materiais",
    "Desligar projetores e ar-condicionado",
    "Recolher máquina de café",
    "Lançar custos",
    "Guardar e organizar tudo",
    "Atualizar listagem de participação",
  ]),
];

const formacao = (comAlmoco: boolean): ProductTemplate => ({
  turma: [
    ...preOperacao(),
    ...pastas(["Apresentação", "Certificados", "Contratos", "Crachás", "Fichário", "Material"]),
    ...organizar(["Criar modelo de contrato", "Criar controle operacional", "Criar controle financeiro", "Criar planilha de reposição", "Criar formulário e planilha de inscrição"]),
    ...reposicao,
    ...finalCurso(true),
  ],
  encontro: encontroPresencial(comAlmoco),
});

/** Chave = sigla do produto. */
export const CHECKLIST_TEMPLATES: Record<string, ProductTemplate> = {
  GP: formacao(false),
  FL: formacao(true),
  FLE: formacao(true),
  VN: formacao(true),
  FRH: {
    turma: [
      ...preOperacao(),
      ...pastas(["Apresentação", "Certificados", "Contratos", "Crachás", "Material"]),
      ...organizar(["Criar modelo de contrato", "Criar controle operacional", "Criar controle financeiro", "Criar formulário e planilha de inscrição"]),
      ...finalCurso(false),
    ],
    encontro: encontroPresencial(false),
  },
  CON: {
    turma: [
      ...preOperacao(false),
      ...pastas(["Apresentação", "Contratos", "Prismas", "Tela", "Agenda"]),
      ...organizar(["Criar modelo de contrato", "Criar controle financeiro", "Criar formulário e planilha de inscrição"]),
    ],
    encontro: [
      ...sec("1 semana antes", -7, ["Solicitar desenho e roteiro do encontro (Daniel)", "Confirmar cardápio", "Mandar mensagem no grupo com enquete de confirmação"]),
      ...sec("3 dias antes", -3, [
        "Verificar prismas de mesa de participantes, docente e staff",
        "Solicitar impressão de material (se houver)",
        "Solicitar bombons",
        "Enviar mensagem de confirmação no grupo",
        "Confirmar se está tudo ok com cardápio e coffee",
      ]),
      ...sec("2 dias antes", -2, ["Enviar mensagem individual para quem ainda não confirmou presença"]),
      ...sec("1 dia antes", -1, [
        "Separar material (canetas, folhas de anotação etc.)",
        "Verificar prismas",
        "Imprimir lista de presença",
        "Verificar material da gráfica",
        "Separar extensões, notebooks e fita",
        "Verificar material",
      ]),
      ...sec("No dia", 0, [
        "Verificar layout da sala",
        "Organizar prismas e lista de presença",
        "Organizar pastas, canetas e bombons",
        "Verificar slides, microfones e som",
        "Alinhar horário de servir com os garçons",
        "Dar suporte ao palestrante e aos convidados",
        "Ficar de olho no coffee",
      ]),
    ],
  },
  OIA: {
    turma: sec("Preparação", -30, ["Criar documento no Drive", "Criar formulário de inscrição", "Reservar salas e datas na agenda"]),
    encontro: [],
  },
  FAM: {
    turma: [...sec("Preparação", -45, ["Contrato dos patrocinadores"]), ...sec("Preparação", -30, ["Convite aos participantes"])],
    encontro: [
      ...sec("1 semana antes · patrocinador e palestrante", -7, ["Solicitar vídeo institucional", "Perguntas para a dinâmica", "Dados dos participantes", "Enviar lista de convidados"]),
      ...sec("1 semana antes · marketing", -7, [
        "Arte do banner",
        "Arte dos crachás (docente, staff e inscritos)",
        "Arte dos prismas",
        "Ao receber as artes, conferir e encaminhar para impressão",
      ]),
      ...sec("1 semana antes · restaurante", -7, ["Confirmar cardápio", "Redigir contrato"]),
      ...sec("3 dias antes", -3, [
        "Cortar cordas para crachá",
        "Separar pastas, folhas de anotação e canetas",
        "Conferir programação",
        "Mandar e-mail aos convidados lembrando do evento",
        "Lista de presença",
        "Confirmar número de convidados com o restaurante",
        "Salvar site com os temporizadores 1 e 2",
      ]),
      ...sec("1 dia antes", -1, [
        "Mensagem lembrando que o evento é no dia seguinte",
        "Salvar vídeos no pen drive (vídeo, vinheta etc.)",
        "Arrumar crachás",
        "Organizar caixa para levar tudo",
      ]),
      ...sec("No dia", 0, [
        "Verificar layout da sala",
        "Organizar crachás e lista de presença",
        "Organizar pastas e canetas",
        "Verificar slides, microfones e som",
        "Alinhar horário de servir com os garçons",
        "Organizar brindes (se houver)",
        "Dar suporte ao palestrante e aos convidados",
      ]),
    ],
  },
  AGRO: {
    turma: [
      ...pastas(["Contratos", "Contratos assinados", "Mapa de mídia", "Permutas", "Política de privacidade", "Comprovantes", "Fotos", "Material dos patrocinadores", "Logo", "Vídeos"]).map((i) => ({ ...i, offsetDays: -120 })),
      ...sec("Patrocínio", -120, ["Arrecadar patrocinadores"]),
      ...sec("Patrocínio", -90, ["Formular contratos dos patrocinadores", "Enviar contratos para assinatura", "Mensagem explicando a cota", "Mensagem sobre visita técnica, informações do evento e estandes"]),
      ...sec("Patrocínio", -45, ["Solicitar materiais dos patrocinadores", "Verificar se algum patrocinador vai mandar algo para o coffee"]),
      ...sec("Produção", -45, ["Mandar fazer sacolas e crachás", "Mandar fazer brinde / mimo", "Artes das palestras, banners e totens", "Contratar coffee", "Contratar extras (pipoca, brigadeiro)", "Contratar equipe"]),
      ...sec("Convidados e credenciamento", -30, ["Planilha de mailing", "Cadastro de convidados", "Fazer programação", "Perguntas da palestra"]),
      ...sec("Convidados e credenciamento", -7, ["Planilha de credenciamento", "Planilha de controle (ingressos, lugares, vídeos)", "Ficha para anfitriões", "Cadastro de veículos da staff", "Imprimir reserva de lugares"]),
    ],
    encontro: [],
  },
};

/** Produtos-evento que entram no cadastro junto com as formações. */
export const EVENT_PRODUCTS = [
  { code: "OIA", name: "Operação IA", color: "#CE66FF", defaultPrice: null, sortOrder: 8 },
  { code: "FAM", name: "Futuro à Mesa RH", color: "#8A6A4F", defaultPrice: null, sortOrder: 9 },
  { code: "AGRO", name: "Seminário do Agro", color: "#4F8A3A", defaultPrice: null, sortOrder: 10 },
];
