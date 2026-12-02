import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import { Alert } from "react-native";

import { ApiError } from "../services/api/client";
import {
  approveParticipant,
  closeMatch,
  joinMatch,
  leaveMatch,
  rejectParticipant,
} from "../services/api/matches";
import { queryKeys } from "../services/queryKeys";
import type { MatchDetail, ParticipationStatus, PublicUser } from "../types";
import { useMatchDetail, type UseMatchDetailOptions } from "./useMatchDetail";

export interface UseMatchParticipationResult {
  match: MatchDetail | null;
  userStatus: ParticipationStatus | null;
  isLoading: boolean;
  /** Falha ao carregar a partida que não é 404 (rede, servidor): vale tentar de novo. */
  isError: boolean;
  refetch: () => Promise<unknown>;
  join: () => Promise<void>;
  cancel: () => void;
  close: () => void;
  approve: (userId: string) => Promise<void>;
  /** Pede confirmação e recusa a solicitação pendente de `userId` (só o organizador). */
  reject: (userId: string, userName: string) => void;
}

export function useMatchParticipation(
  matchId: string,
  currentUser: PublicUser | null,
  options: UseMatchDetailOptions = {}
): UseMatchParticipationResult {
  const queryClient = useQueryClient();
  const { match, isLoading, isError, refetch } = useMatchDetail(matchId, options);

  const userStatus = useMemo((): ParticipationStatus | null => {
    if (!match || !currentUser) return null;
    const found = match.participants.find((p) => p.user.id === currentUser.id);
    if (!found || found.status === "cancelled") return null;
    return found.status;
  }, [match, currentUser]);

  const invalidate = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.match(matchId) });
    void queryClient.invalidateQueries({ queryKey: ["matches"] });
  }, [queryClient, matchId]);

  const join = useCallback(async () => {
    if (!match) return;
    try {
      await joinMatch(matchId);
      invalidate();
    } catch (err) {
      // Erros de negócio (partida lotada, solicitação recusada) têm mensagem própria da API.
      const message = err instanceof ApiError ? err.message : "Tente novamente em instantes.";
      Alert.alert("Não foi possível participar", message);
    }
  }, [match, matchId, invalidate]);

  const cancel = useCallback(() => {
    Alert.alert("Cancelar participação", "Tem certeza que deseja cancelar?", [
      { text: "Não", style: "cancel" },
      {
        text: "Sim, cancelar",
        style: "destructive",
        onPress: async () => {
          try {
            await leaveMatch(matchId);
            invalidate();
          } catch {
            Alert.alert("Não foi possível cancelar", "Tente novamente em instantes.");
          }
        },
      },
    ]);
  }, [matchId, invalidate]);

  const close = useCallback(() => {
    Alert.alert("Encerrar partida", "Tem certeza que deseja encerrar esta partida?", [
      { text: "Não", style: "cancel" },
      {
        text: "Sim, encerrar",
        style: "destructive",
        onPress: async () => {
          try {
            await closeMatch(matchId);
            invalidate();
          } catch {
            Alert.alert("Não foi possível encerrar", "Tente novamente em instantes.");
          }
        },
      },
    ]);
  }, [matchId, invalidate]);

  const approve = useCallback(
    async (userId: string) => {
      try {
        await approveParticipant(matchId, userId);
        invalidate();
      } catch {
        Alert.alert("Não foi possível aprovar", "Tente novamente em instantes.");
      }
    },
    [matchId, invalidate]
  );

  const reject = useCallback(
    (userId: string, userName: string) => {
      Alert.alert(
        "Recusar solicitação",
        `${userName} não poderá pedir para entrar nesta partida de novo.`,
        [
          { text: "Voltar", style: "cancel" },
          {
            text: "Recusar",
            style: "destructive",
            onPress: async () => {
              try {
                await rejectParticipant(matchId, userId);
                invalidate();
              } catch {
                Alert.alert("Não foi possível recusar", "Tente novamente em instantes.");
              }
            },
          },
        ]
      );
    },
    [matchId, invalidate]
  );

  return { match, userStatus, isLoading, isError, refetch, join, cancel, close, approve, reject };
}
