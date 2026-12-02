import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { Txt } from "@/components/text";
import { Button, TextField, Touch } from "@/components/ui";

// Second step of password sign-in for accounts with two-factor enabled.
export function TwoFactorStep({
  loading,
  error,
  onVerify,
}: {
  loading: boolean;
  error: string | null;
  onVerify: (code: string, backup: boolean) => void;
}) {
  const { t } = useTranslation(["mobile"]);
  const [backup, setBackup] = useState(false);
  const [code, setCode] = useState("");
  const ready = backup ? code.trim().length > 0 : code.length === 6;

  return (
    <View style={{ gap: 28, paddingTop: 20 }}>
      <View style={{ gap: 8 }}>
        <Txt variant="title">{t("mobile:signIn.twoFactor.title")}</Txt>
        <Txt variant="body" tone="muted" style={{ lineHeight: 22 }}>
          {t(
            backup
              ? "mobile:signIn.twoFactor.backupMessage"
              : "mobile:signIn.twoFactor.message",
          )}
        </Txt>
      </View>
      <TextField
        label={t(
          backup
            ? "mobile:signIn.twoFactor.backupLabel"
            : "mobile:signIn.twoFactor.label",
        )}
        value={code}
        onChangeText={(value) => {
          const next = backup ? value : value.replace(/\D/g, "").slice(0, 6);
          setCode(next);
          if (!backup && next.length === 6) onVerify(next, false);
        }}
        keyboardType={backup ? "default" : "number-pad"}
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        autoCapitalize="none"
        autoCorrect={false}
        autoFocus
        mono
      />
      {error ? (
        <Txt variant="meta" tone="danger" style={{ lineHeight: 18 }}>
          {error}
        </Txt>
      ) : null}
      <Button
        label={t("mobile:signIn.twoFactor.verify")}
        disabled={!ready}
        loading={loading}
        onPress={() => onVerify(code, backup)}
      />
      <Touch
        onPress={() => {
          setBackup(!backup);
          setCode("");
        }}
        style={{ alignItems: "center" }}
      >
        <Txt variant="bodySm" weight="semibold">
          {t(
            backup
              ? "mobile:signIn.twoFactor.useAuthenticator"
              : "mobile:signIn.twoFactor.useBackup",
          )}
        </Txt>
      </Touch>
    </View>
  );
}
