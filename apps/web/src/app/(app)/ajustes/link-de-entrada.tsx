"use client";

import { useEffect, useState } from "react";
import { BotaoCopiar } from "@/components/ui/copy-button";

/** O endereço da entrada com a marca do cliente, montado no endereço em que o painel está aberto. */
export function LinkDeEntrada({ organizationId }: { organizationId: string }) {
  const [url, setUrl] = useState("");
  useEffect(() => setUrl(`${window.location.origin}/login?marca=${organizationId}`), [organizationId]);
  if (!url) return null;
  return (
    <div className="flex items-center gap-2 rounded-xl border border-line bg-panel-soft/50 px-3 py-2">
      <code className="min-w-0 flex-1 truncate text-apoio text-ink-soft">{url}</code>
      <BotaoCopiar texto={url} rotulo="Copiar o link de entrada" />
    </div>
  );
}
