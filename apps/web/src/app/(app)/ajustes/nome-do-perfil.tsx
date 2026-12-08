"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";

/** O nome de quem está logado, editável. O e-mail só se troca em Segurança, que pede confirmação. */
export function NomeDoPerfil({ nome, email }: { nome: string; email: string }) {
  const router = useRouter();
  const [valor, setValor] = useState(nome);
  const [salvando, setSalvando] = useState(false);
  const [situacao, setSituacao] = useState<"salvo" | "erro" | null>(null);

  async function salvar(evento: FormEvent) {
    evento.preventDefault();
    setSalvando(true);
    setSituacao(null);
    try {
      const resposta = await fetch("/api/conta/nome", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nome: valor }),
      });
      setSituacao(resposta.ok ? "salvo" : "erro");
      if (resposta.ok) router.refresh();
    } catch {
      setSituacao("erro");
    } finally {
      setSalvando(false);
    }
  }

  const mudou = valor.trim().length >= 2 && valor.trim() !== nome;

  return (
    <form onSubmit={salvar} className="grid gap-4 sm:grid-cols-2">
      <Field label="Nome" hint="Aparece no menu, na equipe e nas notas que você escrever.">
        {(id) => (
          <Input
            id={id}
            value={valor}
            onChange={(e) => setValor(e.target.value)}
            minLength={2}
            maxLength={80}
            required
          />
        )}
      </Field>
      <Field label="E-mail" hint="Usado para entrar e receber avisos.">
        {(id) => <Input id={id} value={email} readOnly className="text-ink-mute" />}
      </Field>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <Button type="submit" size="sm" loading={salvando} disabled={!mudou}>
          Salvar nome
        </Button>
        <Link
          href="/ajustes?aba=seguranca"
          className="focus-ring rounded text-apoio text-ink-mute underline underline-offset-2 hover:text-ink"
        >
          Trocar o e-mail em Segurança
        </Link>
        {situacao === "salvo" ? <span className="text-apoio text-success">Nome salvo</span> : null}
        {situacao === "erro" ? (
          <span className="text-apoio text-danger">Não foi possível salvar. Use de 2 a 80 caracteres.</span>
        ) : null}
      </div>
    </form>
  );
}
