import { describe, expect, it } from "vitest";
import {
  isPublicAuthFailureRequest,
  shouldClearSessionForUnauthorizedRequest,
} from "./httpAuth";

describe("isPublicAuthFailureRequest", () => {
  it("identifica falha de login e cadastro", () => {
    expect(isPublicAuthFailureRequest("/auth/login")).toBe(true);
    expect(isPublicAuthFailureRequest("/usuarios")).toBe(true);
    expect(isPublicAuthFailureRequest("/combinados")).toBe(false);
    expect(isPublicAuthFailureRequest("/auth/logout")).toBe(false);
  });
});

describe("shouldClearSessionForUnauthorizedRequest", () => {
  it("limpa a sessão quando o 401 pertence ao token atual", () => {
    expect(
      shouldClearSessionForUnauthorizedRequest(
        "/combinados/42",
        "Bearer token-atual",
        "token-atual",
      ),
    ).toBe(true);
  });

  it("preserva a sessão atual quando uma requisição antiga retorna 401", () => {
    expect(
      shouldClearSessionForUnauthorizedRequest(
        "/combinados/42",
        "Bearer token-antigo",
        "token-atual",
      ),
    ).toBe(false);
  });

  it("não limpa uma sessão por uma requisição sem token ou pública", () => {
    expect(
      shouldClearSessionForUnauthorizedRequest("/combinados/42", undefined, "token-atual"),
    ).toBe(false);
    expect(
      shouldClearSessionForUnauthorizedRequest(
        "/auth/login",
        "Bearer token-atual",
        "token-atual",
      ),
    ).toBe(false);
  });
});
