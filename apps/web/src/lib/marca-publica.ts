const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api";

export interface MarcaPublica {
  nome: string;
  logoUrl: string | null;
  brandColor: string | null;
  estilo: string | null;
}

/** A marca de um cliente para a tela de entrada (`/login?marca=<id>`). Sem id válido, null. */
export async function marcaPublica(id: string | undefined): Promise<MarcaPublica | null> {
  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  try {
    const resposta = await fetch(`${API_URL}/publico/marca/${id}`, { next: { revalidate: 300 } });
    return resposta.ok ? ((await resposta.json()) as MarcaPublica) : null;
  } catch {
    return null;
  }
}

/** A marca pelo apelido do cliente, para o link curto `/entrar/<apelido>`. */
export async function marcaPeloApelido(apelido: string | undefined): Promise<MarcaPublica | null> {
  if (!apelido || !/^[a-z0-9-]{1,80}$/.test(apelido)) return null;
  try {
    const resposta = await fetch(`${API_URL}/publico/marca/endereco/${apelido}`, { next: { revalidate: 300 } });
    return resposta.ok ? ((await resposta.json()) as MarcaPublica) : null;
  } catch {
    return null;
  }
}
