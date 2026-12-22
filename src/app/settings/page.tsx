import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { SettingsForm } from "@/features/settings/SettingsForm";
import { getActiveUser, getSettings } from "@/server/queries";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations("metadata"))("settings") });

export default async function SettingsPage() {
  const [user, settings] = await Promise.all([getActiveUser(), getSettings()]);
  // The key resets the form when the profile changes.
  return <SettingsForm key={user?.id} settings={settings} />;
}
