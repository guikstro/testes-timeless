"use client";

import { useEffect } from "react";
import { COOKIE_DO_PERIODO } from "@/lib/periodo-escolhido-nome";

/** Guarda o período em uso para as outras telas abrirem nele. Não desenha nada. */
export function LembraPeriodo({ dias }: { dias: number }) {
  useEffect(() => {
    document.cookie = `${COOKIE_DO_PERIODO}=${dias}; path=/; max-age=${60 * 60 * 24 * 180}; samesite=lax`;
  }, [dias]);
  return null;
}
