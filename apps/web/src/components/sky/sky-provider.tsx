"use client";

import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { corValida } from "@/lib/sky/desenho";
import {
  PADRAO_DA_SKY,
  type PersonalizacaoDaSky,
  type SkyDaConta,
} from "@/lib/sky/tipos";
import { GavetaDaSky } from "./gaveta-da-sky";

interface ContextoDaSky {
  personalizacao: PersonalizacaoDaSky;
  corDaMarca: string;
  /** "A Sky ganhou o Gorro": peças ganhas que a equipe ainda não viu. */
  avisos: SkyDaConta["avisos"];
  /** Só quem muda os ajustes da conta troca a Sky (ela vale para a equipe inteira). */
  podeMudar: boolean;
  abreGaveta: () => void;
  troca: (p: PersonalizacaoDaSky) => void;
}

const Contexto = createContext<ContextoDaSky | null>(null);

const FORA_DO_PROVEDOR: ContextoDaSky = {
  personalizacao: PADRAO_DA_SKY,
  corDaMarca: corValida(null),
  avisos: [],
  podeMudar: false,
  abreGaveta: () => undefined,
  troca: () => undefined,
};

/** A Sky da conta. Fora do provedor (página pública, teste), a Sky padrão. */
export function useSky(): ContextoDaSky {
  return useContext(Contexto) ?? FORA_DO_PROVEDOR;
}

/**
 * Guarda a Sky da conta para a barra ⌘K, a pergunta do Início e o chat, e
 * abre a gaveta "A sua Sky". Lida no layout, uma vez por página.
 */
export function SkyProvider({
  inicial,
  brandColor,
  podeMudar,
  children,
}: {
  inicial: SkyDaConta | null;
  brandColor: string | null;
  podeMudar: boolean;
  children: ReactNode;
}) {
  const [personalizacao, setPersonalizacao] = useState<PersonalizacaoDaSky>(
    inicial?.personalizacao ?? PADRAO_DA_SKY,
  );
  const [avisos, setAvisos] = useState(inicial?.avisos ?? []);
  const [aberta, setAberta] = useState(false);
  const corDaMarca = corValida(brandColor);

  // "Movimento" desligado para a Sky e para a jornada do Início: vale em qualquer tela.
  useEffect(() => {
    const raiz = document.documentElement;
    if (personalizacao.movimento) delete raiz.dataset.skyParado;
    else raiz.dataset.skyParado = "";
  }, [personalizacao.movimento]);

  const abreGaveta = useCallback(() => {
    setAberta(true);
    if (avisos.length > 0) {
      setAvisos([]);
      void fetch("/api/sky/avisos-vistos", { method: "POST" }).catch(
        () => null,
      );
    }
  }, [avisos.length]);

  const valor = useMemo<ContextoDaSky>(
    () => ({
      personalizacao,
      corDaMarca,
      avisos,
      podeMudar,
      abreGaveta,
      troca: setPersonalizacao,
    }),
    [personalizacao, corDaMarca, avisos, podeMudar, abreGaveta],
  );

  return (
    <Contexto.Provider value={valor}>
      {children}
      <GavetaDaSky aberta={aberta} fecha={() => setAberta(false)} />
    </Contexto.Provider>
  );
}
