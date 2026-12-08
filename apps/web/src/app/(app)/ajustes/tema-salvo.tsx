"use client";

import { useState } from "react";
import { ThemeToggle } from "@/components/theme-toggle";

/** O alternador de tema que também grava a escolha na conta. */
export function TemaSalvo() {
  const [erro, setErro] = useState(false);
  return (
    <div className="flex flex-col items-end gap-1">
      <ThemeToggle
        comRotulo
        aoEscolher={(tema) => {
          setErro(false);
          void fetch("/api/conta/tema", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ tema }),
          }).then(
            (r) => setErro(!r.ok),
            () => setErro(true),
          );
        }}
      />
      {erro ? <span className="text-rotulo text-danger">Não foi possível salvar na conta.</span> : null}
    </div>
  );
}
