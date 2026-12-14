/** Materiais prontos que já estão no Drive (2027 > Formações), por código de formação. Entram no seed se a formação ainda não tem nada. */
import type { MaterialKind } from "../shared/materials";

type Item = { kind: MaterialKind; title: string; id: string; folder?: boolean };
const f = (id: string, folder?: boolean) => (folder ? `https://drive.google.com/drive/folders/${id}` : `https://drive.google.com/file/d/${id}/view`);

const RAW: Record<string, { folder: string; items: Item[] }> = {
  GP: {
    folder: "1nNnUenBWq8X-foKHorLZoHiuc8LwOMfq",
    items: [
      { kind: "cracha", title: "Crachá 2027 (modelo 11,9 x 14 cm)", id: "1FvfthZTT_thVTla5NddbmSQogTnw7wHJ" },
      { kind: "certificado", title: "Certificado 2027 (A4)", id: "1-5bG20-mXJ0HIQOiGQbsJi-cdboi-Bn6" },
      { kind: "fichario", title: "Fichário 2027 completo (52,5 x 29,5 cm)", id: "1M5IBTLHg8vOTeyEM2SKa0xA7D2bySndR" },
      { kind: "fichario", title: "Folha de apresentação Cegente 2027 (A4)", id: "1l4qnJbZjUSuT4Eu9wlLTr6Y3UW7X3AV6" },
      { kind: "carta", title: "Carta de agradecimento 2027 (A4)", id: "1GoGGbxlsqdILl_GaeUGg6nyvY02ffnix" },
      { kind: "apresentacao", title: "Pasta Apresentação (desktop e mobile)", id: "15Y62bjkkMC9zobLJeyDlJimcSaiGZvNo", folder: true },
    ],
  },
  FL: {
    folder: "1RdWB7IqMIe9f4KEEKtRLV2sPazEJdoWb",
    items: [
      { kind: "cracha", title: "Crachá 2027 (modelo 11,9 x 14 cm)", id: "1eWEAOEskxcbgXpwHRjlGmVZJGttFjyIA" },
      { kind: "cracha", title: "Crachá 2027 (exemplo preenchido)", id: "1q7oaKa8MkW-HAqoh7XmvVoadGCt0Bt_1" },
      { kind: "certificado", title: "Certificado 2027 (A4)", id: "1yIQ567s8m_qhluEO2il9YlYNVBuK6AvO" },
      { kind: "apostila", title: "Capa da apostila 2027 (A4)", id: "1HRZ5MC6_P0HvLR46_YWCUkoLaDZAJSEr" },
      { kind: "apresentacao", title: "Apresentação 2027 (PDF)", id: "1X2edZRCd5mUZHF9z_bMIJNP3hCdnHTBc" },
      { kind: "apresentacao", title: "Apresentação 2027 (celular)", id: "1dsEvkxBRgkQkPUaqT7RknJQI-DpQFHSS" },
    ],
  },
  FLE: {
    folder: "1jb_k5xT4Y0bWOQ3AlNxpR22EkY6WvdR4",
    items: [
      { kind: "cracha", title: "Crachá 2027 (modelo 11,9 x 14 cm)", id: "1Ku5Tpm5w5-X0BpkDFFMwMzxO5IFXDmc_" },
      { kind: "certificado", title: "Certificado 2027 (A4)", id: "1prxJ3evA65ObBUR8Ztfwet-IzW1tzDTk" },
      { kind: "apostila", title: "Capa da apostila 2027 (A4)", id: "1C5ZGvkOwhc6urwn2BOmYyPBKgXEzg-o_" },
      { kind: "apresentacao", title: "Apresentação 2027 (PDF)", id: "1phhjG8IndDkeS83Z6wY_meJ3bg1ETssH" },
      { kind: "apresentacao", title: "Apresentação 2027 (celular)", id: "1e6pi4zO2SRHzityucBiHwS8SqvuMeoHH" },
    ],
  },
  VN: {
    folder: "1_r1edryuqUnnx1ryQ719hlztHq1eFNN7",
    items: [
      { kind: "cracha", title: "Crachá 2027 (modelo 11,9 x 14 cm)", id: "1mFZzU60wkiHFwDHE-l_GAYp9kj1AN_Vk" },
      { kind: "certificado", title: "Certificado 2027 (A4)", id: "1Ish3fXrmoZMy5SrBpStFW0AdeAvSSobQ" },
      { kind: "apresentacao", title: "Apresentação 2027 (PDF)", id: "1NSNfwkdPpWL51jVcbx-D2PvmJ-jxjDWD" },
      { kind: "apresentacao", title: "Apresentação 2027 (celular)", id: "1xBUh-XSb22aJ6atP7E-AfrA6odjnxyW0" },
    ],
  },
  OIA: {
    folder: "1xwZXvzukrO05UV4R-0N5EWKetAqrKiOh",
    items: [
      { kind: "cracha", title: "Crachá 2027 (modelo)", id: "1qf1NNFgIx8vJqFpbwAaUyj1htkp133zn" },
      { kind: "cracha", title: "Crachá 2027 (modelo em PDF)", id: "1ND6ARG5qBLC3q3kAy_oLmEL594j1DKx_" },
      { kind: "cracha", title: "Crachá 2027 (exemplo preenchido)", id: "1lURGjR82mYjqkD6S4U_-MAKllil_Jokt" },
      { kind: "certificado", title: "Certificado 2027 (modelo)", id: "1WJInmkrGlPR9-afkjpIA-EUpF4JzAg2Z" },
      { kind: "certificado", title: "Certificado 2027 (modelo em PDF)", id: "10eezVBgTRKhSrfzPsETbQUeiajsF6aO1" },
      { kind: "certificado", title: "Certificado 2027 (exemplo preenchido)", id: "1v8axUuvKUkyJNLyGvkZMEjDi1BIyjW7V" },
      { kind: "apostila", title: "Capa do material 2027 (A4)", id: "1blxARyn5F8zFn2o7L7zC-aEyS3-Lu4U0" },
      { kind: "apostila", title: "Capa do material 2027 (PDF)", id: "1vLDhanZCB0VVjXUJsTbntW30coP_2EgX" },
    ],
  },
};

export const LIBRARY = Object.fromEntries(
  Object.entries(RAW).map(([code, v]) => [
    code,
    { folderUrl: f(v.folder, true), items: v.items.map((it, i) => ({ kind: it.kind, title: it.title, url: f(it.id, it.folder), year: 2027, sortOrder: i + 1 })) },
  ]),
);
