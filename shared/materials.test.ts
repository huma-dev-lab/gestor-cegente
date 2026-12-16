import { describe, expect, it } from "vitest";
import { driveId, driveThumb, materialKindForTask } from "./materials";

describe("materiais", () => {
  it("extrai id do Drive", () => {
    expect(driveId("https://drive.google.com/file/d/1FvfthZTT_thVTla5NddbmSQogTnw7wHJ/view?usp=drivesdk")).toBe("1FvfthZTT_thVTla5NddbmSQogTnw7wHJ");
    expect(driveId("https://drive.google.com/drive/folders/1nNnUenBWq8X-foKHorLZoHiuc8LwOMfq?usp=sharing")).toBe("1nNnUenBWq8X-foKHorLZoHiuc8LwOMfq");
    expect(driveId("https://exemplo.com/a.png")).toBeNull();
    expect(driveThumb("https://drive.google.com/drive/folders/1nNnUenBWq8X-foKHorLZoHiuc8LwOMfq")).toBeNull();
  });
  it("liga tarefa ao tipo de material", () => {
    expect(materialKindForTask("Arte dos crachás (docente, staff e inscritos)")).toBe("cracha");
    expect(materialKindForTask("Emitir certificados")).toBe("certificado");
    expect(materialKindForTask("Criar pasta Crachás")).toBeNull();
    expect(materialKindForTask("Comprar café")).toBeNull();
  });
});

import { companyKey, cpfFormat, cpfValid } from "./signup";
describe("ficha de inscrição", () => {
  it("valida CPF", () => {
    expect(cpfValid("529.982.247-25")).toBe(true);
    expect(cpfValid("111.111.111-11")).toBe(false);
    expect(cpfValid("529.982.247-24")).toBe(false);
    expect(cpfFormat("52998224725")).toBe("529.982.247-25");
  });
  it("compara empresas", () => {
    expect(companyKey("Metaltec do Brasil LTDA")).toBe(companyKey("METALTEC DO BRASIL"));
  });
});
