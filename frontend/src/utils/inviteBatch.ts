export interface ConviteLoteValido {
  ok: true;
  total: number;
  ids: number[];
}

export interface ConviteLoteInvalido {
  ok: false;
  mensagem: string;
}

export function validarConviteEmLote(
  ids: Array<number | undefined | null>,
): ConviteLoteValido | ConviteLoteInvalido {
  const validos = ids.filter((id): id is number => typeof id === "number");
  if (validos.length === 0) {
    return {
      ok: false,
      mensagem: "Adicione pelo menos um participante antes de convidar.",
    };
  }
  return { ok: true, total: validos.length, ids: validos };
}
