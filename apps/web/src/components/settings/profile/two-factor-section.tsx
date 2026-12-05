import { ShieldCheckIcon } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { ConfirmDialog } from "@/components/settings/confirm-dialog";
import { TwoFactorSetupDialog } from "@/components/settings/profile/two-factor-setup-dialog";
import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsRow } from "@/components/settings/settings-row";
import { SettingsSection } from "@/components/settings/settings-section";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import useListAccounts from "@/hooks/queries/use-list-accounts";
import { authClient } from "@/lib/auth-client";
import { toast } from "@/lib/toast";

// Authenticator-app sign-in. Only accounts with a password can enable it,
// since the factor protects password sign-in.
export function TwoFactorSection({
  enabled,
  refetchUser,
}: {
  enabled: boolean;
  refetchUser: () => void;
}) {
  const { t } = useTranslation();
  const passwordId = useId();
  const accounts = useListAccounts();
  const [setupOpen, setSetupOpen] = useState(false);
  const [disableOpen, setDisableOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);

  if (!accounts.data?.some((account) => account.providerId === "credential"))
    return null;

  const disable = async () => {
    setPending(true);
    const result = await authClient.twoFactor.disable({ password });
    setPending(false);
    if (result.error) {
      toast.error(
        result.error.message || t("settings:informationPage.twoFactor.error"),
      );
      return;
    }
    toast.success(t("settings:informationPage.twoFactor.disabledToast"));
    setDisableOpen(false);
    setPassword("");
    refetchUser();
  };

  return (
    <SettingsSection
      title={t("settings:informationPage.twoFactor.sectionTitle")}
    >
      <SettingsCard>
        <SettingsRow
          icon={<ShieldCheckIcon />}
          title={t("settings:informationPage.twoFactor.title")}
          description={t(
            enabled
              ? "settings:informationPage.twoFactor.enabledDescription"
              : "settings:informationPage.twoFactor.description",
          )}
        >
          {enabled ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setDisableOpen(true)}
            >
              {t("settings:informationPage.twoFactor.disable")}
            </Button>
          ) : (
            <Button type="button" size="sm" onClick={() => setSetupOpen(true)}>
              {t("settings:informationPage.twoFactor.enable")}
            </Button>
          )}
        </SettingsRow>
      </SettingsCard>
      <TwoFactorSetupDialog
        open={setupOpen}
        onOpenChange={setSetupOpen}
        onEnabled={refetchUser}
      />
      <ConfirmDialog
        open={disableOpen}
        onOpenChange={(next) => {
          setDisableOpen(next);
          if (!next) setPassword("");
        }}
        title={t("settings:informationPage.twoFactor.disableTitle")}
        description={t("settings:informationPage.twoFactor.disableDescription")}
        confirmLabel={t("settings:informationPage.twoFactor.disable")}
        pending={pending}
        confirmDisabled={!password}
        onConfirm={() => void disable()}
      >
        <div className="space-y-2">
          <Label htmlFor={passwordId}>{t("auth:forms.password")}</Label>
          <Input
            id={passwordId}
            type="password"
            autoComplete="current-password"
            disabled={pending}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </div>
      </ConfirmDialog>
    </SettingsSection>
  );
}
