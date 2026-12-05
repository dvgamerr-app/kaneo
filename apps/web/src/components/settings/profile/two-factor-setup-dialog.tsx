import QRCode from "qrcode";
import { useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { TwoFactorCodeInput } from "@/components/auth/two-factor-code-input";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";
import { toast } from "@/lib/toast";

type Setup = { totpURI: string; backupCodes: string[] };

// Enabling takes three steps: confirm the password, scan the QR code and save
// the backup codes, then prove the app works with a first code.
export function TwoFactorSetupDialog({
  open,
  onOpenChange,
  onEnabled,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEnabled: () => void;
}) {
  const { t } = useTranslation();
  const fieldId = useId();
  const [password, setPassword] = useState("");
  const [setup, setSetup] = useState<Setup | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [pending, setPending] = useState(false);
  const secret = setup
    ? new URL(setup.totpURI).searchParams.get("secret")
    : null;

  useEffect(() => {
    if (open) return;
    setPassword("");
    setSetup(null);
    setQr(null);
    setCode("");
    setPending(false);
  }, [open]);

  useEffect(() => {
    if (!setup) return;
    let cancelled = false;
    void QRCode.toDataURL(setup.totpURI, { margin: 1, width: 192 }).then(
      (url) => {
        if (!cancelled) setQr(url);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [setup]);

  const start = async () => {
    setPending(true);
    const result = await authClient.twoFactor.enable({
      password,
      method: "totp",
    });
    setPending(false);
    if (result.error || !result.data || result.data.method !== "totp") {
      toast.error(
        result.error?.message || t("settings:informationPage.twoFactor.error"),
      );
      return;
    }
    setSetup(result.data);
  };

  const confirm = async (value: string) => {
    if (pending) return;
    setPending(true);
    const result = await authClient.twoFactor.verifyTotp({ code: value });
    setPending(false);
    if (result.error) {
      toast.error(result.error.message || t("auth:twoFactor.invalidCode"));
      setCode("");
      return;
    }
    toast.success(t("settings:informationPage.twoFactor.enabledToast"));
    onEnabled();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup>
        <DialogHeader>
          <DialogTitle>
            {t("settings:informationPage.twoFactor.setupTitle")}
          </DialogTitle>
          <DialogDescription>
            {t(
              setup
                ? "settings:informationPage.twoFactor.scanDescription"
                : "settings:informationPage.twoFactor.passwordDescription",
            )}
          </DialogDescription>
        </DialogHeader>
        <DialogPanel className="space-y-4">
          {setup ? (
            <>
              <div className="flex flex-col items-center gap-2">
                {qr ? (
                  <img
                    src={qr}
                    alt={t("settings:informationPage.twoFactor.qrAlt")}
                    width={192}
                    height={192}
                    className="rounded-md bg-white"
                  />
                ) : (
                  <div className="size-48 rounded-md bg-muted" />
                )}
                {secret ? (
                  <p className="break-all text-center font-mono text-xs text-muted-foreground">
                    {secret}
                  </p>
                ) : null}
              </div>
              <div className="space-y-1.5">
                <p className="text-sm font-medium">
                  {t("settings:informationPage.twoFactor.backupCodes")}
                </p>
                <p className="text-xs text-muted-foreground">
                  {t("settings:informationPage.twoFactor.backupHint")}
                </p>
                <ul className="grid grid-cols-2 gap-1 rounded-md border border-border p-2 font-mono text-xs">
                  {setup.backupCodes.map((backup) => (
                    <li key={backup}>{backup}</li>
                  ))}
                </ul>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={fieldId}>
                  {t("settings:informationPage.twoFactor.enterCode")}
                </Label>
                <TwoFactorCodeInput
                  id={fieldId}
                  value={code}
                  onChange={setCode}
                  onComplete={(value) => void confirm(value)}
                  disabled={pending}
                />
              </div>
            </>
          ) : (
            <form
              className="space-y-1.5"
              onSubmit={(event) => {
                event.preventDefault();
                if (password) void start();
              }}
            >
              <Label htmlFor={fieldId}>{t("auth:forms.password")}</Label>
              <Input
                id={fieldId}
                type="password"
                autoComplete="current-password"
                autoFocus
                disabled={pending}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </form>
          )}
        </DialogPanel>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
          >
            {t("common:actions.cancel")}
          </Button>
          {setup ? (
            <Button
              type="button"
              size="sm"
              loading={pending}
              disabled={code.length < 6}
              onClick={() => void confirm(code)}
            >
              {t("settings:informationPage.twoFactor.enable")}
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              loading={pending}
              disabled={!password}
              onClick={() => void start()}
            >
              {t("settings:informationPage.twoFactor.continue")}
            </Button>
          )}
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}
