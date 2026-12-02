import { fireEvent, render, screen } from "@testing-library/react-native";
import React from "react";

import type { MatchStatus, ParticipationStatus } from "../../types";
import MatchDetailActions from "../MatchDetailActions";

function renderActions(
  matchStatus: MatchStatus,
  userStatus: ParticipationStatus | null,
  isOrganizer = false
) {
  const handlers = {
    onJoin: jest.fn(),
    onCancel: jest.fn(),
    onClose: jest.fn(),
    onOpenChat: jest.fn(),
    onRate: jest.fn(),
  };
  render(
    <MatchDetailActions
      matchStatus={matchStatus}
      userStatus={userStatus}
      isOrganizer={isOrganizer}
      {...handlers}
    />
  );
  return handlers;
}

describe("MatchDetailActions", () => {
  it("oferece Participar a quem não participa de partida aberta", () => {
    const { onJoin } = renderActions("open", null);

    fireEvent.press(screen.getByText("Participar"));

    expect(onJoin).toHaveBeenCalledTimes(1);
  });

  it("mostra a recusa no lugar de Participar para quem foi recusado", () => {
    renderActions("open", "rejected");

    expect(screen.getByText("Solicitação recusada pelo organizador")).toBeTruthy();
    expect(screen.queryByText("Participar")).toBeNull();
  });

  it("mostra a recusa mesmo com a partida lotada", () => {
    renderActions("full", "rejected");

    expect(screen.getByText("Solicitação recusada pelo organizador")).toBeTruthy();
    expect(screen.queryByText("Partida lotada")).toBeNull();
  });

  it("mostra Partida lotada a quem não participa de partida cheia", () => {
    renderActions("full", null);

    expect(screen.getByText("Partida lotada")).toBeTruthy();
  });

  it("permite cancelar a solicitação pendente", () => {
    const { onCancel } = renderActions("open", "pending");

    fireEvent.press(screen.getByText("Cancelar solicitação"));

    expect(screen.getByText("Aguardando aprovação")).toBeTruthy();
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("dá ao participante confirmado o chat e a saída, sem encerramento", () => {
    const { onOpenChat } = renderActions("open", "confirmed");

    fireEvent.press(screen.getByText("Chat da partida"));

    expect(onOpenChat).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Cancelar participação")).toBeTruthy();
    expect(screen.queryByText("Encerrar partida")).toBeNull();
  });

  it("dá ao organizador o encerramento, sem a saída", () => {
    const { onClose } = renderActions("open", "confirmed", true);

    fireEvent.press(screen.getByText("Encerrar partida"));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Cancelar participação")).toBeNull();
  });

  it("oferece a avaliação ao confirmado de partida encerrada", () => {
    const { onRate } = renderActions("closed", "confirmed");

    fireEvent.press(screen.getByText("Avaliar participantes"));

    expect(screen.getByText("Partida encerrada")).toBeTruthy();
    expect(onRate).toHaveBeenCalledTimes(1);
  });

  it("não oferece avaliação em partida cancelada", () => {
    renderActions("cancelled", "confirmed");

    expect(screen.getByText("Partida encerrada")).toBeTruthy();
    expect(screen.queryByText("Avaliar participantes")).toBeNull();
  });
});
