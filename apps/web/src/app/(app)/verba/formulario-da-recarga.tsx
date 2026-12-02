"use client";

import { useActionState, useEffect, useRef } from "react";
import { DatePicker } from "@/components/ui/date";
import { Input } from "@/components/ui/input";
import { EstadoDaVerba, registrarRecarga } from "./verba-actions";

const inicial: EstadoDaVerba = {};
const ROTULO = "mb-1.5 block text-apoio font-medium text-ink-mute";

/** O registro de uma recarga por Pix ou boleto: valor, dia e, se quiser, uma nota. */
export function FormularioDaRecarga({ plataforma }: { plataforma: "GOOGLE" | "META" }) {
  const [estado, acao, enviando] = useActionState(registrarRecarga, inicial);
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (estado.okEm) form.current?.reset();
  }, [estado.okEm]);

  return (
    <form ref={form} action={acao} className="mt-4 space-y-3 border-t border-line pt-4">
      <input type="hidden" name="plataforma" value={plataforma} />
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={`recarga-valor-${plataforma}`} className={ROTULO}>
            Valor pago
          </label>
          <Input id={`recarga-valor-${plataforma}`} name="valor" required inputMode="decimal" placeholder="500,00" className="tabular-nums" />
        </div>
        <div>
          <label htmlFor={`recarga-dia-${plataforma}`} className={ROTULO}>
            Caiu na conta em
          </label>
          <DatePicker id={`recarga-dia-${plataforma}`} name="pagoEm" required defaultValue={new Date().toISOString().slice(0, 10)} />
        </div>
      </div>
      <div>
        <label htmlFor={`recarga-nota-${plataforma}`} className={ROTULO}>
          Observação <span className="text-ink-mute/70">(opcional)</span>
        </label>
        <Input id={`recarga-nota-${plataforma}`} name="observacao" maxLength={80} placeholder="Pix de dezembro" />
      </div>
      {estado.erro ? (
        <p role="alert" className="border-l-2 border-danger pl-3 text-corpo text-danger">
          {estado.erro}
        </p>
      ) : null}
      <div className="flex items-center gap-4">
        <button
          type="submit"
          disabled={enviando}
          aria-busy={enviando || undefined}
          className="focus-ring inline-flex h-10 items-center rounded-full bg-accent px-5 text-corpo font-semibold text-accent-contrast transition-all hover:brightness-110 disabled:pointer-events-none disabled:opacity-60"
        >
          {enviando ? "Registrando" : "Registrar recarga"}
        </button>
        {estado.okEm ? (
          <span role="status" className="text-corpo text-ink-mute">
            Recarga registrada.
          </span>
        ) : null}
      </div>
    </form>
  );
}
