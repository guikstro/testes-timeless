"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { definirNumeroDosAvisos, testarNumeroDosAvisos } from "./actions";

export interface ContaParaAvisos {
  id: string;
  nome: string;
  conectado: boolean;
}

/**
 * Escolhe a conta cujo WhatsApp (pelo QR Code) envia os avisos às equipes
 * dos clientes, e manda um teste para conferir.
 */
export function NumeroDosAvisos({
  contas,
  atual,
  conectado,
}: {
  contas: ContaParaAvisos[];
  atual: string | null;
  conectado: boolean;
}) {
  const [escolhida, setEscolhida] = useState(atual ?? "");
  const [telefone, setTelefone] = useState("");
  const [salvando, salva] = useTransition();
  const [testando, testa] = useTransition();
  const [mensagem, setMensagem] = useState<{ erro: boolean; texto: string } | null>(null);

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <Field
          label="Conta que envia"
          hint={contas.length ? undefined : "Nenhuma conta tem WhatsApp pelo QR Code. Conecte o número da Timeless numa conta primeiro."}
        >
          {(id, ligacao) => (
            <Select id={id} {...ligacao} value={escolhida} onChange={(evento) => setEscolhida(evento.target.value)}>
              <option value="">Nenhuma: avisos só por e-mail</option>
              {contas.map((conta) => (
                <option key={conta.id} value={conta.id}>
                  {conta.nome} ({conta.conectado ? "conectado" : "desconectado"})
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Button
          type="button"
          variant="secondary"
          loading={salvando}
          disabled={escolhida === (atual ?? "")}
          onClick={() => {
            setMensagem(null);
            salva(async () => {
              const r = await definirNumeroDosAvisos(escolhida || null);
              setMensagem(r.erro ? { erro: true, texto: r.erro } : { erro: false, texto: "Conta salva." });
            });
          }}
        >
          {salvando ? "Salvando" : "Salvar"}
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <Field label="Enviar um teste para" hint={conectado ? undefined : "Disponível quando a conta escolhida estiver conectada."}>
          {(id, ligacao) => (
            <Input
              id={id}
              {...ligacao}
              type="tel"
              inputMode="tel"
              value={telefone}
              onChange={(evento) => setTelefone(evento.target.value)}
              placeholder="(85) 99999-0000"
            />
          )}
        </Field>
        <Button
          type="button"
          variant="secondary"
          loading={testando}
          disabled={!conectado || telefone.replace(/\D/g, "").length < 10}
          onClick={() => {
            setMensagem(null);
            testa(async () => {
              const r = await testarNumeroDosAvisos(telefone);
              setMensagem(r.erro ? { erro: true, texto: r.erro } : { erro: false, texto: "Teste enviado." });
            });
          }}
        >
          {testando ? "Enviando" : "Enviar teste"}
        </Button>
      </div>

      {mensagem ? (
        <p role="status" className={`text-apoio lg:col-span-2 ${mensagem.erro ? "text-danger" : "text-success"}`}>
          {mensagem.texto}
        </p>
      ) : null}
    </div>
  );
}
