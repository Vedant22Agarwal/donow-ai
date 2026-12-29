
import { useEffect, useState } from "react";
import api from "../../services/api";

import {
  User,
  SlidersHorizontal,
  Palette,
  Bell,
  Shield,
  Sparkles,
  Save,
  Globe,
  Clock,
  Moon,
  Sun,
  Check,
} from "lucide-react";

const SETTINGS_SECTIONS = [
  { id: "profile", label: "Profile", icon: User },
  { id: "preferences", label: "Preferences", icon: SlidersHorizontal },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "security", label: "Security", icon: Shield },
  { id: "assistant", label: "AI & Assistant", icon: Sparkles },
];

function Settings() {
  const [activeSection, setActiveSection] = useState("profile");

  // Profile and API states
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Preferences
  const [language, setLanguage] = useState("en");
  const [timezone, setTimezone] = useState("Asia/Kolkata");

  const [savedLanguage, setSavedLanguage] = useState("en");
  const [savedTimezone, setSavedTimezone] = useState("Asia/Kolkata");

  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [saveError, setSaveError] = useState("");

  // Local appearance settings
  const [theme, setTheme] = useState("dark");

  // Local notification settings
  const [notifications, setNotifications] = useState({
    taskReminders: true,
    deadlineAlerts: true,
    dailySummary: false,
    weeklyReport: true,
  });

  // Local assistant settings
  const [assistantSettings, setAssistantSettings] = useState({
    voiceResponses: true,
    proactiveSuggestions: true,
    adaptivePlanning: true,
  });

  const hasPreferenceChanges =
    language !== savedLanguage ||
    timezone !== savedTimezone;

  // ---------------------------------------------
  // FETCH PROFILE AND PREFERENCES
  // ---------------------------------------------

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await api.get("/auth/me");

        if (!response.data.success) {
          throw new Error("Unable to load your profile.");
        }

        const user = response.data.user;

        const userLanguage =
          user.preferences?.language || "en";

        const userTimezone =
          user.preferences?.timezone || "Asia/Kolkata";

        setProfile(user);

        setLanguage(userLanguage);
        setTimezone(userTimezone);

        setSavedLanguage(userLanguage);
        setSavedTimezone(userTimezone);
      } catch (err) {
        console.error("Settings fetch error:", err);

        setError(
          err.response?.data?.message ||
            err.message ||
            "Unable to load your account settings."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchSettings();
  }, []);

  // ---------------------------------------------
  // SAVE PREFERENCES
  // ---------------------------------------------

  const handleSavePreferences = async () => {
    try {
      setSaving(true);
      setSaveMessage("");
      setSaveError("");

      const response = await api.patch("/users/preferences", {
        language,
        timezone,
      });

      if (!response.data.success) {
        throw new Error("Unable to save preferences.");
      }

      const updatedPreferences =
        response.data.user.preferences;

      setProfile((previous) => ({
        ...previous,
        preferences: updatedPreferences,
      }));

      setLanguage(updatedPreferences.language);
      setTimezone(updatedPreferences.timezone);

      setSavedLanguage(updatedPreferences.language);
      setSavedTimezone(updatedPreferences.timezone);

      setSaveMessage("Preferences saved successfully.");
    } catch (err) {
      console.error("Save preferences error:", err);

      setSaveError(
        err.response?.data?.message ||
          err.message ||
          "Unable to save preferences."
      );
    } finally {
      setSaving(false);
    }
  };

  // ---------------------------------------------
  // TOGGLE HANDLERS
  // ---------------------------------------------

  const toggleNotification = (key) => {
    setNotifications((previous) => ({
      ...previous,
      [key]: !previous[key],
    }));
  };

  const toggleAssistantSetting = (key) => {
    setAssistantSettings((previous) => ({
      ...previous,
      [key]: !previous[key],
    }));
  };

  // ---------------------------------------------
  // REUSABLE TOGGLE
  // ---------------------------------------------

  const renderToggle = (checked, onChange) => (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onChange}
      className={`relative h-6 w-11 shrink-0 rounded-full transition ${
        checked ? "bg-violet-600" : "bg-slate-600"
      }`}
    >
      <span
        className={`absolute top-1 h-4 w-4 rounded-full bg-white transition ${
          checked ? "left-6" : "left-1"
        }`}
      />
    </button>
  );

  // ---------------------------------------------
  // PROFILE
  // ---------------------------------------------

  const renderProfile = () => (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold">
          Profile information
        </h2>

        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Manage your personal information and account details.
        </p>
      </div>

      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
        <div className="mb-6 flex items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-violet-500/10 text-xl font-bold text-violet-500">
            {profile?.name?.charAt(0)?.toUpperCase() || "U"}
          </div>

          <div className="min-w-0">
            <p className="font-semibold">
              {profile?.name || "User"}
            </p>

            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Your DoNow AI account
            </p>
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label className="mb-2 block text-sm font-medium">
              Full name
            </label>

            <input
              type="text"
              value={profile?.name || ""}
              disabled
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-4 py-3 text-sm opacity-70"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium">
              Email address
            </label>

            <input
              type="email"
              value={profile?.email || ""}
              disabled
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-4 py-3 text-sm opacity-70"
            />
          </div>
        </div>

        <p className="mt-4 text-xs text-[var(--text-muted)]">
          Profile editing is currently disabled.
        </p>
      </section>
    </div>
  );

  // ---------------------------------------------
  // PREFERENCES
  // ---------------------------------------------

  const renderPreferences = () => (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold">
          Preferences
        </h2>

        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Customize your language, region and time settings.
        </p>
      </div>

      <section className="space-y-5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
        <div>
          <label className="mb-2 flex items-center gap-2 text-sm font-medium">
            <Globe size={16} className="text-violet-500" />
            Language
          </label>

          <select
            value={language}
            onChange={(event) => {
              setLanguage(event.target.value);
              setSaveMessage("");
              setSaveError("");
            }}
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-4 py-3 text-sm outline-none focus:border-violet-500"
          >
            <option value="en">English</option>
            <option value="hi">हिन्दी</option>
            <option value="bn">বাংলা</option>
            <option value="ta">தமிழ்</option>
            <option value="te">తెలుగు</option>
          </select>
        </div>

        <div>
          <label className="mb-2 flex items-center gap-2 text-sm font-medium">
            <Clock size={16} className="text-violet-500" />
            Timezone
          </label>

          <select
            value={timezone}
            onChange={(event) => {
              setTimezone(event.target.value);
              setSaveMessage("");
              setSaveError("");
            }}
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-4 py-3 text-sm outline-none focus:border-violet-500"
          >
            <option value="Asia/Kolkata">
              India (Asia/Kolkata)
            </option>
            <option value="UTC">UTC</option>
            <option value="America/New_York">New York</option>
            <option value="Europe/London">London</option>
            <option value="Asia/Dubai">Dubai</option>
            <option value="Asia/Singapore">Singapore</option>
          </select>
        </div>
      </section>
    </div>
  );

  // ---------------------------------------------
  // APPEARANCE
  // ---------------------------------------------

  const renderAppearance = () => (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold">
          Appearance
        </h2>

        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Choose how DoNow AI looks on your device.
        </p>
      </div>

      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
        <p className="mb-4 text-sm font-medium">
          Interface theme
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          {[
            { id: "dark", label: "Dark", icon: Moon },
            { id: "light", label: "Light", icon: Sun },
          ].map((option) => {
            const Icon = option.icon;
            const selected = theme === option.id;

            return (
              <button
                key={option.id}
                type="button"
                onClick={() => setTheme(option.id)}
                className={`flex items-center justify-between rounded-xl border p-4 transition ${
                  selected
                    ? "border-violet-500 bg-violet-500/10"
                    : "border-[var(--border)] hover:border-violet-500/50"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon size={19} className="text-violet-500" />
                  <span className="text-sm font-medium">
                    {option.label}
                  </span>
                </span>

                {selected && (
                  <Check size={17} className="text-violet-500" />
                )}
              </button>
            );
          })}
        </div>

        <p className="mt-4 text-xs text-[var(--text-muted)]">
          Theme selection is currently a preview.
        </p>
      </section>
    </div>
  );

  // ---------------------------------------------
  // NOTIFICATIONS
  // ---------------------------------------------

  const renderNotifications = () => (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold">
          Notifications
        </h2>

        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Decide which reminders and updates you want to receive.
        </p>
      </div>

      <section className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-5 sm:px-6">
        {[
          {
            key: "taskReminders",
            title: "Task reminders",
            description: "Get reminded about your scheduled tasks.",
          },
          {
            key: "deadlineAlerts",
            title: "Deadline alerts",
            description: "Know when an important deadline is approaching.",
          },
          {
            key: "dailySummary",
            title: "Daily summary",
            description: "Receive a summary of your daily progress.",
          },
          {
            key: "weeklyReport",
            title: "Weekly progress report",
            description: "Review your productivity at the end of each week.",
          },
        ].map((item) => (
          <div
            key={item.key}
            className="flex items-center justify-between gap-4 py-5"
          >
            <div className="min-w-0">
              <p className="text-sm font-medium">
                {item.title}
              </p>

              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                {item.description}
              </p>
            </div>

            {renderToggle(notifications[item.key], () =>
              toggleNotification(item.key)
            )}
          </div>
        ))}
      </section>
    </div>
  );

  // ---------------------------------------------
  // SECURITY
  // ---------------------------------------------

  const renderSecurity = () => (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold">
          Security
        </h2>

        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Manage your account security.
        </p>
      </div>

      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-emerald-500/10 p-3 text-emerald-500">
            <Shield size={20} />
          </div>

          <div>
            <p className="font-medium">
              Account protection
            </p>

            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Your account is protected by DoNow AI authentication.
            </p>
          </div>
        </div>

        <div className="mt-6 border-t border-[var(--border)] pt-5">
          <p className="text-sm font-medium">
            Password management
          </p>

          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Password changes and active session management will be available
            here.
          </p>
        </div>
      </section>
    </div>
  );

  // ---------------------------------------------
  // AI & ASSISTANT
  // ---------------------------------------------

  const renderAssistant = () => (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold">
          AI & Assistant
        </h2>

        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Configure how your AI execution assistant helps you.
        </p>
      </div>

      <section className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-5 sm:px-6">
        {[
          {
            key: "voiceResponses",
            title: "Voice responses",
            description: "Allow the assistant to respond using generated speech.",
          },
          {
            key: "proactiveSuggestions",
            title: "Proactive suggestions",
            description: "Let the assistant suggest your next best action.",
          },
          {
            key: "adaptivePlanning",
            title: "Adaptive planning",
            description: "Allow plans to adapt when tasks are delayed or missed.",
          },
        ].map((item) => (
          <div
            key={item.key}
            className="flex items-center justify-between gap-4 py-5"
          >
            <div className="min-w-0">
              <p className="text-sm font-medium">
                {item.title}
              </p>

              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                {item.description}
              </p>
            </div>

            {renderToggle(assistantSettings[item.key], () =>
              toggleAssistantSetting(item.key)
            )}
          </div>
        ))}
      </section>
    </div>
  );

  // ---------------------------------------------
  // SECTION CONTENT
  // ---------------------------------------------

  const sectionContent = {
    profile: renderProfile,
    preferences: renderPreferences,
    appearance: renderAppearance,
    notifications: renderNotifications,
    security: renderSecurity,
    assistant: renderAssistant,
  };

  // ---------------------------------------------
  // LOADING STATE
  // ---------------------------------------------

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-[var(--text-secondary)]">
        Loading your settings...
      </div>
    );
  }

  // ---------------------------------------------
  // SETTINGS UI
  // ---------------------------------------------

  return (
    <div className="min-h-full bg-[var(--surface-secondary)] px-4 py-6 text-[var(--text-primary)] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-7">

        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">
            Settings
          </h1>

          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            Manage your account, preferences and assistant experience.
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-4 text-sm text-red-500">
            {error}
          </div>
        )}

        <div className="grid items-start gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">

          <nav className="flex gap-2 overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-2 lg:sticky lg:top-6 lg:flex-col">
            {SETTINGS_SECTIONS.map((section) => {
              const Icon = section.icon;
              const selected = activeSection === section.id;

              return (
                <button
                  key={section.id}
                  type="button"
                  onClick={() => setActiveSection(section.id)}
                  className={`flex shrink-0 items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-medium transition lg:w-full ${
                    selected
                      ? "bg-violet-600/10 text-violet-500"
                      : "text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Icon size={18} />
                  <span>{section.label}</span>
                </button>
              );
            })}
          </nav>

          <main className="min-w-0 space-y-6">
            {sectionContent[activeSection]()}

            {activeSection === "preferences" && (
              <>
                {saveMessage && (
                  <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3 text-sm text-emerald-500">
                    {saveMessage}
                  </div>
                )}

                {saveError && (
                  <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-3 text-sm text-red-500">
                    {saveError}
                  </div>
                )}
              </>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
              <p className="text-xs text-[var(--text-muted)]">
                {activeSection === "preferences"
                  ? "Your preferences are saved to your account."
                  : "Changes in this section are currently local previews."}
              </p>

              {activeSection === "preferences" && (
                <button
                  type="button"
                  onClick={handleSavePreferences}
                  disabled={!hasPreferenceChanges || saving}
                  className="flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Save size={16} />
                  {saving ? "Saving..." : "Save changes"}
                </button>
              )}
            </div>

          </main>
        </div>
      </div>
    </div>
  );
}

export default Settings;
