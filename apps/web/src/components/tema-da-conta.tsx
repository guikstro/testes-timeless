"use client";

import { useEffect } from "react";

const CHAVE = "timeless-theme";

/**
 * O tema salvo na conta vale em qualquer aparelho: ao entrar, ele substitui o
 * que este navegador tinha guardado. O script do <head> continua aplicando o
 * do navegador antes da primeira pintura; aqui só corrige quando difere.
 */
export function TemaDaConta({ tema }: { tema: "claro" | "escuro" | "sistema" | null | undefined }) {
  useEffect(() => {
    if (!tema) return;
    const guardado = window.localStorage.getItem(CHAVE);
    const desejado = tema === "claro" ? "light" : tema === "escuro" ? "dark" : null;
    if (guardado === desejado) return;
    if (desejado) window.localStorage.setItem(CHAVE, desejado);
    else window.localStorage.removeItem(CHAVE);
    const escuro = desejado === "dark" || (!desejado && window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.classList.toggle("dark", escuro);
  }, [tema]);
  return null;
}
