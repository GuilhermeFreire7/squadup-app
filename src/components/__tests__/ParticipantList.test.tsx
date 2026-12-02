import { fireEvent, render, screen } from "@testing-library/react-native";
import React from "react";

import type { Participant, PublicUser } from "../../types";
import ParticipantList from "../ParticipantList";

function user(id: string, name: string): PublicUser {
  return {
    id,
    name,
    age: 28,
    location: "Rio de Janeiro, RJ",
    favoriteSports: ["football"],
    level: "intermediate",
    averageRating: 4.5,
    matchesPlayed: 3,
    isVerified: false,
  };
}

const PARTICIPANTS: Participant[] = [
  { user: user("u1", "Ana Souza"), status: "confirmed" },
  { user: user("u2", "Bruno Lima"), status: "pending" },
  { user: user("u3", "Carla Dias"), status: "rejected" },
  { user: user("u4", "Davi Melo"), status: "cancelled" },
];

describe("ParticipantList", () => {
  it("lista confirmados e pendentes, sem recusados nem cancelados", () => {
    render(<ParticipantList participants={PARTICIPANTS} />);

    expect(screen.getByText("Ana Souza")).toBeTruthy();
    expect(screen.getByText("Bruno Lima")).toBeTruthy();
    expect(screen.queryByText("Carla Dias")).toBeNull();
    expect(screen.queryByText("Davi Melo")).toBeNull();
  });

  it("esconde Aprovar e Recusar de quem não é organizador", () => {
    render(<ParticipantList participants={PARTICIPANTS} />);

    expect(screen.queryByText("Aprovar")).toBeNull();
    expect(screen.queryByText("Recusar")).toBeNull();
  });

  it("repassa id e nome do solicitante ao recusar", () => {
    const onReject = jest.fn();
    render(
      <ParticipantList participants={PARTICIPANTS} onApprove={jest.fn()} onReject={onReject} />
    );

    fireEvent.press(screen.getByText("Recusar"));

    expect(onReject).toHaveBeenCalledWith("u2", "Bruno Lima");
  });

  it("repassa o id do solicitante ao aprovar", () => {
    const onApprove = jest.fn();
    render(
      <ParticipantList participants={PARTICIPANTS} onApprove={onApprove} onReject={jest.fn()} />
    );

    fireEvent.press(screen.getByText("Aprovar"));

    expect(onApprove).toHaveBeenCalledWith("u2");
  });
});
