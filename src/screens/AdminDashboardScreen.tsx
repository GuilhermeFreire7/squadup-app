import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useMemo, useState } from "react";
import { FlatList, Pressable, Text, View } from "react-native";

import Avatar from "../components/Avatar";
import Chip from "../components/Chip";
import EmptyState from "../components/EmptyState";
import Header from "../components/Header";
import { useReports } from "../hooks/useReports";
import type { AppRootStackParamList } from "../navigation/types";
import { colors, shadows, type IconName } from "../theme";
import type { Report } from "../types";
import {
  isReportResolved,
  REASON_LABELS,
  STATUS_COLORS,
  STATUS_LABELS,
} from "../utils/reportLabels";

type Nav = NativeStackNavigationProp<AppRootStackParamList>;

function formatReportDate(isoString: string): string {
  const date = new Date(isoString);
  return date.toLocaleDateString("pt-BR");
}

type ReportView = "pending" | "resolved";

const EMPTY_STATE: Record<ReportView, { icon: IconName; title: string; description: string }> = {
  pending: {
    icon: "shield-check-outline",
    title: "Nenhuma denúncia pendente",
    description: "Tudo em dia. Novas denúncias aparecem aqui.",
  },
  resolved: {
    icon: "archive-outline",
    title: "Nenhuma denúncia resolvida",
    description: "As denúncias que você arquivar, advertir ou banir aparecem aqui.",
  },
};

export default function AdminDashboardScreen() {
  const navigation = useNavigation<Nav>();
  const { reports } = useReports();
  const [view, setView] = useState<ReportView>("pending");

  const { pending, resolved } = useMemo(() => {
    const newestFirst = [...reports].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return {
      pending: newestFirst.filter((r) => !isReportResolved(r.status)),
      resolved: newestFirst.filter((r) => isReportResolved(r.status)),
    };
  }, [reports]);
  const visibleReports = view === "pending" ? pending : resolved;
  const pendingCount = pending.length;
  const emptyState = EMPTY_STATE[view];

  let pendingText = "Nenhuma denúncia pendente";
  if (pendingCount === 1) pendingText = "1 denúncia pendente";
  else if (pendingCount > 1) pendingText = `${pendingCount} denúncias pendentes`;

  function renderItem({ item }: { item: Report }) {
    return (
      <Pressable
        onPress={() => navigation.navigate("ReportDetail", { reportId: item.id })}
        accessibilityRole="button"
        accessibilityLabel={`Denúncia contra ${item.reportedUser.name}`}
        className="bg-white rounded-card border border-secondary-200/70 p-4 mb-3 flex-row items-center gap-3 active:opacity-90"
        style={shadows.card}
      >
        <Avatar name={item.reportedUser.name} photoUrl={item.reportedUser.photoUrl} size="md" />
        <View className="flex-1">
          <Text className="text-sm font-bold text-secondary-900" numberOfLines={1}>
            {item.reportedUser.name}
          </Text>
          <Text className="text-xs text-secondary-500 mt-0.5" numberOfLines={1}>
            {REASON_LABELS[item.reason]} · {formatReportDate(item.createdAt)}
          </Text>
        </View>
        <View className={`self-start rounded-full px-2.5 py-1 ${STATUS_COLORS[item.status].bg}`}>
          <Text className={`text-caption font-semibold ${STATUS_COLORS[item.status].text}`}>
            {STATUS_LABELS[item.status]}
          </Text>
        </View>
      </Pressable>
    );
  }

  return (
    <View className="flex-1 bg-secondary-50">
      <Header title="Painel administrativo" onBack={() => navigation.goBack()} />

      <View className="flex-row items-center gap-2 px-5 pt-5 pb-3">
        <MaterialCommunityIcons
          name="shield-alert-outline"
          size={16}
          color={pendingCount > 0 ? colors.warning : colors.secondary[500]}
        />
        <Text className="text-sm font-medium text-secondary-500">{pendingText}</Text>
      </View>

      <View className="flex-row gap-2 px-5 pb-3" accessibilityRole="radiogroup">
        <Chip
          label={`Pendentes (${pending.length})`}
          selected={view === "pending"}
          onPress={() => setView("pending")}
          accessibilityLabel="Denúncias pendentes"
        />
        <Chip
          label={`Resolvidas (${resolved.length})`}
          selected={view === "resolved"}
          onPress={() => setView("resolved")}
          accessibilityLabel="Denúncias resolvidas"
        />
      </View>

      <FlatList
        data={visibleReports}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={{ padding: 20, paddingTop: 4, flexGrow: 1 }}
        ListEmptyComponent={
          <EmptyState
            icon={emptyState.icon}
            title={emptyState.title}
            description={emptyState.description}
          />
        }
      />
    </View>
  );
}
