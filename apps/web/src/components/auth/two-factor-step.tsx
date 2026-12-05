import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";
import { toast } from "@/lib/toast";
import { authLabelClassName } from "./auth-form-styles";
import { TwoFactorCodeInput } from "./two-factor-code-input";

// Second step of password sign-in for accounts with two-factor enabled.
export function TwoFactorStep({
  onSuccess,
  onCancel,
}: {
  onSuccess: () => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const [useBackup, setUseBackup] = useState(false);
  const [code, setCode] = useState("");
  const [pending, setPending] = useState(false);

  const verify = async (value: string) => {
    if (pending || !value.trim()) return;
    setPending(true);
    const result = useBackup
      ? await authClient.twoFactor.verifyBackupCode({ code: value.trim() })
      : await authClient.twoFactor.verifyTotp({ code: value });
    if (result.error) {
      toast.error(result.error.message || t("auth:twoFactor.invalidCode"));
      setCode("");
      setPending(false);
      return;
    }
    onSuccess();
  };

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void verify(code);
      }}
    >
      <p className="text-sm text-muted-foreground">
        {t(
          useBackup
            ? "auth:twoFactor.backupDescription"
            : "auth:twoFactor.description",
        )}
      </p>
      <div className="flex flex-col gap-2">
        <Label htmlFor="two-factor-code" className={authLabelClassName}>
          {t(useBackup ? "auth:twoFactor.backupLabel" : "auth:twoFactor.label")}
        </Label>
        {useBackup ? (
          <Input
            id="two-factor-code"
            size="lg"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            autoFocus
            disabled={pending}
            value={code}
            onChange={(event) => setCode(event.target.value)}
          />
        ) : (
          <TwoFactorCodeInput
            id="two-factor-code"
            autoFocus
            value={code}
            onChange={setCode}
            onComplete={(value) => void verify(value)}
            disabled={pending}
          />
        )}
      </div>
      <Button
        type="submit"
        size="lg"
        className="w-full"
        loading={pending}
        disabled={!code.trim()}
      >
        {t("auth:twoFactor.verify")}
      </Button>
      <div className="flex items-center justify-between gap-2 text-[13px]">
        <button
          type="button"
          className="text-muted-foreground underline underline-offset-[3px] hover:text-foreground"
          onClick={() => {
            setUseBackup(!useBackup);
            setCode("");
          }}
        >
          {t(
            useBackup
              ? "auth:twoFactor.useAuthenticator"
              : "auth:twoFactor.useBackup",
          )}
        </button>
        <button
          type="button"
          className="text-muted-foreground underline underline-offset-[3px] hover:text-foreground"
          onClick={onCancel}
        >
          {t("auth:twoFactor.back")}
        </button>
      </div>
    </form>
  );
}
