import { SessionsBlock } from "~/components/AccountBlocks";
import { SettingsPage } from "~/components/SettingsPage";
import { TwoFactorBlock } from "~/components/TwoFactorBlock";
import { useSettings } from "~/lib/use-settings";

/** Settings → Security: two-factor (TOTP, required for admins) and signed-in devices (§10). */
export default function Security() {
  const { data, error, reload } = useSettings();
  return (
    <SettingsPage title="Security" back="Settings" loading={!data} error={error}>
      {data && (
        <>
          <TwoFactorBlock on={data.twoFactorOn} isAdmin={data.isAdmin} onChange={reload} />
          <SessionsBlock sessions={data.sessions} onChange={reload} />
        </>
      )}
    </SettingsPage>
  );
}
