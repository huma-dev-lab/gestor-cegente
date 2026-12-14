import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { trpc } from "../lib/trpc";
import { Button, Card, cx, Dot, PageHeader } from "../components/ui";
import { FolderBar, MaterialGrid, MaterialModal, thumbHint, type Material } from "../components/Materials";

export default function LibraryPage() {
  const lookups = trpc.settings.lookups.useQuery();
  const [params, setParams] = useSearchParams();
  const products = (lookups.data?.products ?? []).filter((p) => p.active && p.code !== "INC");
  const productId = Number(params.get("formacao")) || products[0]?.id || 0;
  const lib = trpc.materials.library.useQuery({ productId }, { enabled: !!productId });
  const [modal, setModal] = useState<{ open: boolean; editing: Material | null }>({ open: false, editing: null });

  return (
    <>
      <PageHeader
        title="Biblioteca"
        subtitle="Modelos prontos de cada formação: crachá, certificado, fichário, apresentação. Os arquivos ficam no Drive."
        actions={<Button onClick={() => setModal({ open: true, editing: null })} disabled={!productId}>+ Adicionar material</Button>}
      />
      <div className="flex flex-wrap gap-2 mb-5">
        {products.map((p) => (
          <button
            key={p.id}
            onClick={() => setParams({ formacao: String(p.id) })}
            className={cx("inline-flex items-center gap-2 rounded-full px-4 h-9 text-[13px] font-display font-medium border cursor-pointer transition", p.id === productId ? "bg-ink text-white border-ink" : "bg-white border-line hover:border-ink/30")}
          >
            <Dot color={p.color} />{p.name}
          </button>
        ))}
      </div>
      {lib.data && (
        <div className="space-y-4">
          <FolderBar label={`Pasta do ${lib.data.product.name} no Drive`} url={lib.data.product.driveFolderUrl} target={{ productId }} />
          <Card className="p-6">
            <MaterialGrid
              items={lib.data.items as Material[]}
              onEdit={(m) => setModal({ open: true, editing: m })}
              empty="Nenhum modelo cadastrado para esta formação. Use “Adicionar material” e cole o link do arquivo no Drive."
            />
            <p className="text-[12px] text-gray-2 mt-6">{thumbHint}</p>
          </Card>
        </div>
      )}
      <MaterialModal open={modal.open} editing={modal.editing} target={{ productId }} onClose={() => setModal({ open: false, editing: null })} />
    </>
  );
}
