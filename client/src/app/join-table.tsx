import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { Redirect, useRouter } from "expo-router";
import { errorText } from "@/game/errors";
import { useGameSession } from "@/game/GameSession";
import { nameProblem, playerName } from "@/game/name";
import { saveName, useSavedName } from "@/game/nameStore";
import { updateMode } from "@/game/remoteConfig";
import { useRemoteConfig } from "@/game/UpdateNotice";
import { isRtl, t } from "@/i18n";
import { useCanHost } from "@/pwa/install";
import { LobbyPage } from "@/ui/lobby/LobbyPage";
import { lobby } from "@/ui/lobby/lobbyStyles";
import { NameSheet, PlayingAs } from "@/ui/NameEditor";

/** In a browser tab, joining has its own page that also reads invite links. */
export default function JoinTableRoute() {
  const canHost = useCanHost();
  if (canHost === null) return null;
  if (!canHost) return <Redirect href="/join" />;
  return <JoinTableScreen />;
}

// Short codes are uppercase; older tables still use lowercase UUIDs.
function normalizeCode(code: string) {
  const trimmed = code.trim();
  return trimmed.includes("-") ? trimmed : trimmed.toUpperCase();
}

/** "Join a table" from the home screen: the table's ID and password, and the name to sit down as. */
function JoinTableScreen() {
  const router = useRouter();
  const session = useGameSession();
  useRemoteConfig();
  const align = isRtl() ? "right" : "left";
  const saved = useSavedName();
  const [game, setGame] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [editingName, setEditingName] = useState(false);

  async function sit() {
    if (updateMode() === "force") return;
    const seatedName = saved.name ?? playerName(name);
    if (!seatedName || game.trim().length === 0 || password.trim().length === 0) {
      setError(nameProblem(name) === "blocked" ? t("nameRejected") : t("nameLength"));
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await session.join(seatedName, normalizeCode(game), password.trim());
      if (!saved.name) await saveName(seatedName);
      // The table takes this page's place, so leaving the table lands on home.
      router.replace("/table");
    } catch (cause) {
      setError(errorText(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <LobbyPage
      title={t("joinWithId")}
      footer={
        <>
          <Pressable
            style={({ pressed }) => [lobby.deal, busy && lobby.dealBusy, pressed && lobby.pressed]}
            disabled={busy}
            onPress={() => void sit()}
            accessibilityRole="button"
          >
            <Text style={lobby.dealText}>{busy ? t("sittingDown") : t("sitDown")}</Text>
          </Pressable>
          {error ? <Text style={[lobby.error, { textAlign: align }]}>{error}</Text> : null}
        </>
      }
      overlay={<NameSheet visible={editingName} saved={saved.name} onClose={() => setEditingName(false)} />}
    >
      <View style={lobby.felt}>
        <Text style={[lobby.label, { textAlign: align }]}>{t("tableId")}</Text>
        <TextInput
          style={[lobby.input, lobby.code]}
          value={game}
          onChangeText={setGame}
          autoCapitalize="characters"
          autoCorrect={false}
          placeholder="K7P2QX"
          placeholderTextColor="#73758b"
        />
        <Text style={[lobby.label, { textAlign: align }]}>{t("password")}</Text>
        <TextInput
          style={[lobby.input, lobby.code]}
          value={password}
          onChangeText={setPassword}
          keyboardType="number-pad"
          placeholder="123456"
          placeholderTextColor="#73758b"
        />
        {!saved.loaded ? null : saved.name ? <PlayingAs name={saved.name} onChange={() => setEditingName(true)} /> : <>
          <Text style={[lobby.label, { textAlign: align }]}>{t("yourName")}</Text>
          <TextInput
            style={[lobby.input, { textAlign: align }]}
            value={name}
            onChangeText={setName}
            autoCapitalize="words"
            placeholder={t("enterYourName")}
            placeholderTextColor="#73758b"
            maxLength={24}
          />
          <Text style={[lobby.nameHint, { textAlign: align }]}>{t("nameRemembered")}</Text>
        </>}
      </View>
    </LobbyPage>
  );
}
