import { MaterialCommunityIcons } from "@expo/vector-icons";
import React, { memo } from "react";
import { Text, View } from "react-native";

import { colors } from "../theme";
import type { MatchStatus, ParticipationStatus } from "../types";
import Button from "./Button";

interface MatchDetailActionsProps {
  readonly matchStatus: MatchStatus;
  readonly userStatus: ParticipationStatus | null;
  readonly isOrganizer: boolean;
  readonly onJoin: () => void;
  readonly onCancel: () => void;
  readonly onClose: () => void;
  readonly onOpenChat: () => void;
  readonly onRate: () => void;
}

function StatusNotice({
  icon,
  label,
  tone,
}: Readonly<{
  icon: "check-circle-outline" | "clock-outline" | "close-circle-outline";
  label: string;
  tone: "success" | "warning" | "neutral";
}>) {
  const styles = {
    success: { box: "bg-success-50", text: "text-success-700", color: colors.successText },
    warning: { box: "bg-warning-50", text: "text-warning-700", color: colors.warningText },
    neutral: { box: "bg-secondary-100", text: "text-secondary-700", color: colors.secondary[500] },
  }[tone];
  return (
    <View
      className={`flex-row items-center justify-center gap-2 rounded-control py-2.5 ${styles.box}`}
    >
      <MaterialCommunityIcons name={icon} size={18} color={styles.color} />
      <Text className={`text-label ${styles.text}`}>{label}</Text>
    </View>
  );
}

/** Ações do rodapé da tela de detalhes, conforme a situação da partida e do usuário nela. */
function MatchDetailActions({
  matchStatus,
  userStatus,
  isOrganizer,
  onJoin,
  onCancel,
  onClose,
  onOpenChat,
  onRate,
}: MatchDetailActionsProps) {
  const isMatchOver = matchStatus === "closed" || matchStatus === "cancelled";

  if (isMatchOver) {
    return (
      <View className="gap-3">
        <Button label="Partida encerrada" onPress={() => {}} disabled fullWidth />
        {matchStatus === "closed" && userStatus === "confirmed" && (
          <Button
            label="Avaliar participantes"
            icon="star-outline"
            onPress={onRate}
            variant="ghost"
            fullWidth
          />
        )}
      </View>
    );
  }

  if (userStatus === "confirmed") {
    return (
      <View className="gap-3">
        <StatusNotice icon="check-circle-outline" label="Você está confirmado" tone="success" />
        <Button label="Chat da partida" icon="chat-outline" onPress={onOpenChat} fullWidth />
        {/* O organizador não sai da própria partida (a API recusa com ORGANIZER_CANNOT_LEAVE). */}
        {!isOrganizer && (
          <Button label="Cancelar participação" onPress={onCancel} variant="ghost" fullWidth />
        )}
        {isOrganizer && (
          <Button label="Encerrar partida" onPress={onClose} variant="danger" fullWidth />
        )}
      </View>
    );
  }

  if (userStatus === "pending") {
    return (
      <View className="gap-3">
        <StatusNotice icon="clock-outline" label="Aguardando aprovação" tone="warning" />
        <Button label="Cancelar solicitação" onPress={onCancel} variant="ghost" fullWidth />
      </View>
    );
  }

  if (userStatus === "rejected") {
    return (
      <StatusNotice
        icon="close-circle-outline"
        label="Solicitação recusada pelo organizador"
        tone="neutral"
      />
    );
  }

  if (matchStatus === "full") {
    return <Button label="Partida lotada" onPress={() => {}} disabled fullWidth />;
  }

  return (
    <Button label="Participar" icon="account-plus-outline" onPress={onJoin} size="lg" fullWidth />
  );
}

export default memo(MatchDetailActions);
