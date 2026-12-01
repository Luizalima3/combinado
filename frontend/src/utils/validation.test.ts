import { describe, expect, it } from "vitest";
import {
  getPasswordStrength,
  isValidEmail,
  participantAddErrorMessage,
  passwordsMatch,
} from "./validation";

describe("validation", () => {
  it("valida e-mail em tempo real", () => {
    expect(isValidEmail("ana@combinado.app")).toBe(true);
    expect(isValidEmail("invalido")).toBe(false);
    expect(isValidEmail("maria@semdominio")).toBe(false);
    expect(isValidEmail("usuario@gmail")).toBe(false);
  });

  it("calcula força da senha", () => {
    expect(getPasswordStrength("123")).toBe("fraca");
    expect(getPasswordStrength("Abc123!")).toBe("media");
    expect(getPasswordStrength("Abc123!@#Segura")).toBe("forte");
  });

  it("confirma senhas iguais", () => {
    expect(passwordsMatch("abc123", "abc123")).toBe(true);
    expect(passwordsMatch("abc123", "abc124")).toBe(false);
  });

  it("diferencia e-mail inválido de usuário inexistente ao adicionar participante", () => {
    expect(participantAddErrorMessage("email-invalido", false)).toBe("Informe um e-mail válido.");
    expect(participantAddErrorMessage("ana@combinado.app", false)).toBe(
      "Nenhum usuário encontrado com este e-mail.",
    );
    expect(participantAddErrorMessage("ana@combinado.app", true)).toBeNull();
  });
});
