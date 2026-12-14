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
