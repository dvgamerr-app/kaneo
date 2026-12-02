import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { SettingSwitchRow } from "@/components/admin/settings/setting-switch-row";
import { wikiSettingsOptions } from "@/components/project/wiki/wiki-queries";
import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsSection } from "@/components/settings/settings-section";
import { Button } from "@/components/ui/button";
import { updateWikiSettings } from "@/fetchers/wiki";
import { toast } from "@/lib/toast";

export function WorkspaceWikiSection({ workspaceId }: { workspaceId: string }) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const options = wikiSettingsOptions(workspaceId);
  const { data: settings, isPending, isError, refetch } = useQuery(options);
  const update = useMutation({
    mutationFn: (enabled: boolean) => updateWikiSettings(workspaceId, enabled),
    onSuccess: (values) => {
      client.setQueryData(options.queryKey, values);
      client.invalidateQueries({ queryKey: ["project-wiki", workspaceId] });
      client.invalidateQueries({ queryKey: ["workspace-wiki", workspaceId] });
    },
    onError: () => toast.error(t("common:wiki.settingsError")),
  });

  return (
    <SettingsSection title={t("common:wiki.title")}>
      <SettingsCard>
        {settings && (
          <SettingSwitchRow
            title={t("common:wiki.workspaceSetting")}
            description={
              settings.instanceEnabled
                ? t("common:wiki.workspaceSettingDescription")
                : t("common:wiki.instanceDisabled")
            }
            checked={settings.workspaceEnabled}
            disabled={!settings.instanceEnabled || update.isPending}
            onCheckedChange={(enabled) => update.mutate(enabled)}
          />
        )}
        {isPending && (
          <p role="status" className="p-4 text-sm text-muted-foreground">
            {t("common:wiki.loading")}
          </p>
        )}
        {isError && (
          <div className="flex items-center gap-3 p-4">
            <p role="alert" className="text-sm">
              {t("common:wiki.loadError")}
            </p>
            <Button size="sm" variant="outline" onClick={() => refetch()}>
              {t("common:wiki.retry")}
            </Button>
          </div>
        )}
      </SettingsCard>
    </SettingsSection>
  );
}
