import { ReactNode } from "react";

/**
 * O rótulo pequeno antes de um título: um ponto colorido e o texto em
 * maiúsculas, em fonte mono. É ele que marca o estado ou o assunto da seção,
 * no lugar de uma caixa pintada (as caixas de atenção em marrom foram
 * reprovadas). A cor fica só no ponto; o texto segue neutro.
 */
export type TomDoRotulo = "accent" | "success" | "danger" | "warning" | "neutro";

const PONTO: Record<TomDoRotulo, string> = {
  accent: "bg-accent",
  success: "bg-success",
  danger: "bg-danger",
  warning: "bg-warning",
  neutro: "bg-ink-mute",
};

export function RotuloDaSecao({
  tom = "accent",
  children,
  className = "",
  as: Tag = "p",
}: {
  tom?: TomDoRotulo;
  children: ReactNode;
  className?: string;
  as?: "p" | "span" | "h2" | "h3";
}) {
  return (
    <Tag
      className={`inline-flex items-center gap-2 font-mono text-[0.6875rem] font-medium uppercase leading-none tracking-[0.14em] text-ink-mute ${className}`}
    >
      <span aria-hidden className={`h-1.5 w-1.5 shrink-0 rounded-full ${PONTO[tom]}`} />
      <span>{children}</span>
    </Tag>
  );
}
