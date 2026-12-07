"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { InlineConfirm } from "@/components/ui/inline-confirm";
import { removerRegistro, salvarRegistro, type RegistroDoFormulario } from "./actions";
import {
  ROTULO_DA_TRILHA,
  SITUACAO,
  SITUACOES_DO_TIPO,
  type Registro,
  type TipoDoRegistro,
  type Trilha,
} from "./tipos";

const TIPOS_DA_TRILHA: Record<Trilha, { tipo: TipoDoRegistro; rotulo: string }[]> = {
  TRAFEGO: [{ tipo: "NOTA", rotulo: "Nota da semana" }],
  SITE: [
    { tipo: "NOTA", rotulo: "Nota da semana" },
    { tipo: "ENTREGA", rotulo: "Entrega no site" },
  ],
  INSTAGRAM: [
    { tipo: "NOTA", rotulo: "Nota da semana" },
    { tipo: "POST", rotulo: "Post" },
  ],
};

function vazio(hoje: string): RegistroDoFormulario {
  return {
    trilha: "TRAFEGO",
    tipo: "NOTA",
    titulo: "",
    texto: "",
    situacao: null,
    link: "",
    data: hoje,
  };
}

function doRegistro(r: Registro): RegistroDoFormulario {
  return {
    trilha: r.trilha,
    tipo: r.tipo,
    titulo: r.titulo ?? "",
    texto: r.texto,
    situacao: r.situacao,
    link: r.link ?? "",
    data: r.data,
  };
}

function Formulario({
  inicial,
  id,
  aoTerminar,
  rotulo,
}: {
  inicial: RegistroDoFormulario;
  id: string | null;
  aoTerminar: () => void;
  rotulo: string;
}) {
  const [dados, setDados] = useState(inicial);
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  const muda = (parte: Partial<RegistroDoFormulario>) => setDados((atual) => ({ ...atual, ...parte }));
  const situacoes = dados.tipo === "NOTA" ? [] : SITUACOES_DO_TIPO[dados.tipo];

  function trocaTrilha(trilha: Trilha) {
    const tipos = TIPOS_DA_TRILHA[trilha].map((t) => t.tipo);
    const tipo = tipos.includes(dados.tipo) ? dados.tipo : "NOTA";
    muda({
      trilha,
      tipo,
      situacao: tipo === "NOTA" ? null : (dados.situacao ?? SITUACOES_DO_TIPO[tipo][0]),
    });
  }

  function trocaTipo(tipo: TipoDoRegistro) {
    muda({
      tipo,
      situacao: tipo === "NOTA" ? null : SITUACOES_DO_TIPO[tipo][0],
    });
  }

  function envia(evento: React.FormEvent) {
    evento.preventDefault();
    setErro(null);
    iniciar(async () => {
      const resultado = await salvarRegistro(id, dados);
      if (resultado.erro) setErro(resultado.erro);
      else aoTerminar();
    });
  }

  return (
    <form onSubmit={envia} className="grid gap-4 sm:grid-cols-2">
      <Field label="Trilha">
        {(campo, ligacao) => (
          <Select id={campo} {...ligacao} value={dados.trilha} onChange={(e) => trocaTrilha(e.target.value as Trilha)}>
            {(Object.keys(ROTULO_DA_TRILHA) as Trilha[]).map((t) => (
              <option key={t} value={t}>
                {ROTULO_DA_TRILHA[t]}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Field label="Tipo">
        {(campo, ligacao) => (
          <Select
            id={campo}
            {...ligacao}
            value={dados.tipo}
            onChange={(e) => trocaTipo(e.target.value as TipoDoRegistro)}
          >
            {TIPOS_DA_TRILHA[dados.trilha].map((t) => (
              <option key={t.tipo} value={t.tipo}>
                {t.rotulo}
              </option>
            ))}
          </Select>
        )}
      </Field>
      {dados.tipo !== "NOTA" ? (
        <>
          <Field label="Título">
            {(campo, ligacao) => (
              <Input
                id={campo}
                {...ligacao}
                required
                maxLength={140}
                value={dados.titulo}
                onChange={(e) => muda({ titulo: e.target.value })}
                placeholder={dados.tipo === "POST" ? "Reels sobre o tema da semana" : "Nova página de serviços"}
              />
            )}
          </Field>
          <Field label="Situação">
            {(campo, ligacao) => (
              <Select
                id={campo}
                {...ligacao}
                value={dados.situacao ?? situacoes[0]}
                onChange={(e) =>
                  muda({
                    situacao: e.target.value as RegistroDoFormulario["situacao"],
                  })
                }
              >
                {situacoes.map((s) => (
                  <option key={s} value={s}>
                    {SITUACAO[s].rotulo}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </>
      ) : null}
      <Field
        label={dados.tipo === "NOTA" ? "O que foi feito" : "Detalhe"}
        hint={
          dados.situacao === "AGUARDANDO_CLIENTE" ? "Diga o que falta do cliente. Aparece no aviso do topo." : undefined
        }
        className="sm:col-span-2"
      >
        {(campo, ligacao) => (
          <Textarea
            id={campo}
            {...ligacao}
            required
            rows={3}
            maxLength={1200}
            value={dados.texto}
            onChange={(e) => muda({ texto: e.target.value })}
          />
        )}
      </Field>
      <Field label="Link (opcional)">
        {(campo, ligacao) => (
          <Input
            id={campo}
            {...ligacao}
            type="url"
            value={dados.link}
            onChange={(e) => muda({ link: e.target.value })}
            placeholder="https://"
          />
        )}
      </Field>
      <Field label="Data">
        {(campo, ligacao) => (
          <Input
            id={campo}
            {...ligacao}
            type="date"
            required
            value={dados.data}
            onChange={(e) => muda({ data: e.target.value })}
          />
        )}
      </Field>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <Button type="submit" loading={pendente}>
          {rotulo}
        </Button>
        <Button type="button" variant="ghost" onClick={aoTerminar} disabled={pendente}>
          Cancelar
        </Button>
        {erro ? <p className="text-apoio text-danger">{erro}</p> : null}
      </div>
    </form>
  );
}

/** O "Registrar" da equipe, que abre o formulário no lugar. */
export function NovoRegistro({ hoje }: { hoje: string }) {
  const [aberto, setAberto] = useState(false);
  if (!aberto) {
    return (
      <Button variant="secondary" size="sm" onClick={() => setAberto(true)}>
        Registrar
      </Button>
    );
  }
  return (
    <div className="surface w-full p-5">
      <p className="mb-4 text-corpo font-medium text-ink">Novo registro</p>
      <Formulario inicial={vazio(hoje)} id={null} aoTerminar={() => setAberto(false)} rotulo="Registrar" />
    </div>
  );
}

/** Editar e remover, ao lado de cada registro. Só a equipe vê. */
export function AcoesDoRegistro({ registro }: { registro: Registro }) {
  const [editando, setEditando] = useState(false);
  if (editando) {
    return (
      <div className="mt-3 w-full rounded-xl border border-line p-4">
        <Formulario
          inicial={doRegistro(registro)}
          id={registro.id}
          aoTerminar={() => setEditando(false)}
          rotulo="Salvar"
        />
      </div>
    );
  }
  return (
    <span className="inline-flex items-center gap-1">
      <button
        type="button"
        onClick={() => setEditando(true)}
        className="rounded-lg px-2 py-1 text-apoio text-ink-mute hover:bg-panel-soft hover:text-ink"
      >
        Editar
      </button>
      <InlineConfirm
        aoConfirmar={() => removerRegistro(registro.id)}
        rotuloConfirmar="Remover"
        rotuloPendente="Removendo"
      >
        Remover
      </InlineConfirm>
    </span>
  );
}
