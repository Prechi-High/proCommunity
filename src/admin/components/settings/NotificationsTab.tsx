import { Bell, Clock } from "lucide-react";
import { useAdminSettingsStore } from "@/admin/store/useAdminSettingsStore";
import type { NotificationChannel } from "@/admin/types/settings";

const CHANNEL_OPTIONS: NotificationChannel[] = ["In-app", "Email", "Both"];

export function NotificationsTab() {
  const notifications = useAdminSettingsStore((s) => s.notifications);
  const toggleAlertEnabled = useAdminSettingsStore(
    (s) => s.toggleAlertEnabled,
  );
  const setAlertChannel = useAdminSettingsStore((s) => s.setAlertChannel);
  const toggleDailySummary = useAdminSettingsStore(
    (s) => s.toggleDailySummary,
  );
  const setDailySummaryTime = useAdminSettingsStore(
    (s) => s.setDailySummaryTime,
  );

  return (
    <div className="space-y-4">
      {/* Alert Types & Channels Card */}
      <section
        aria-label="Alert preferences"
        className="bg-[#120C0E] rounded-[20px] border border-[#261C1F] overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-[#261C1F] flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-[10px] bg-[#1B1316] border border-[#261C1F] flex items-center justify-center text-[#D1687A] shrink-0">
            <Bell size={15} />
          </span>
          <div>
            <h2 className="text-[14.5px] font-semibold text-[#F5F3F2]">
              Admin alerts
            </h2>
            <p className="text-[12px] text-[#A8A1A2]">
              Choose which community events trigger an alert and where to receive them.
            </p>
          </div>
        </div>

        <div className="divide-y divide-[#261C1F]">
          {notifications.alerts.map((alert) => (
            <div
              key={alert.id}
              className="px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
            >
              <div className="flex items-start gap-3 min-w-0">
                <button
                  type="button"
                  role="switch"
                  aria-checked={alert.enabled}
                  aria-label={`Toggle ${alert.label}`}
                  onClick={() => toggleAlertEnabled(alert.id)}
                  className={`mt-0.5 w-10 h-6 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 flex items-center ${
                    alert.enabled
                      ? "bg-[#7A0B20] justify-end"
                      : "bg-[#1B1316] border border-[#261C1F] justify-start"
                  }`}
                >
                  <span className="w-4.5 h-4.5 rounded-full bg-[#F5F3F2] shadow-xs" />
                </button>

                <div className="min-w-0 space-y-0.5">
                  <p className="text-[13.5px] font-semibold text-[#F5F3F2]">
                    {alert.label}
                  </p>
                  <p className="text-[12px] text-[#A8A1A2]">
                    {alert.description}
                  </p>
                </div>
              </div>

              {/* Channel Picker */}
              <div
                role="group"
                aria-label={`${alert.label} delivery channel`}
                className={`inline-flex items-center gap-1 p-1 rounded-[12px] bg-[#0A0607] border border-[#261C1F] self-start lg:self-auto shrink-0 ${
                  alert.enabled ? "" : "opacity-50"
                }`}
              >
                {CHANNEL_OPTIONS.map((channel) => {
                  const selected = alert.channel === channel;
                  return (
                    <button
                      key={channel}
                      type="button"
                      disabled={!alert.enabled}
                      onClick={() => setAlertChannel(alert.id, channel)}
                      className={`min-h-[32px] px-3 rounded-[9px] text-[12px] font-semibold whitespace-nowrap transition-colors ${
                        !alert.enabled
                          ? "text-[#8E8788] cursor-not-allowed"
                          : selected
                            ? "bg-[#1B1316] text-[#F5F3F2] border border-[#3A2227] cursor-pointer"
                            : "text-[#A8A1A2] hover:text-[#F5F3F2] cursor-pointer"
                      }`}
                    >
                      {channel}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Daily Summary Digest Card */}
      <section
        aria-label="Daily summary digest"
        className="bg-[#120C0E] rounded-[20px] border border-[#261C1F] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="flex items-start gap-3">
          <button
            type="button"
            role="switch"
            aria-checked={notifications.dailySummaryEnabled}
            aria-label="Toggle daily summary"
            onClick={toggleDailySummary}
            className={`mt-0.5 w-10 h-6 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 flex items-center ${
              notifications.dailySummaryEnabled
                ? "bg-[#7A0B20] justify-end"
                : "bg-[#1B1316] border border-[#261C1F] justify-start"
            }`}
          >
            <span className="w-4.5 h-4.5 rounded-full bg-[#F5F3F2] shadow-xs" />
          </button>

          <div className="space-y-0.5">
            <p className="text-[13.5px] font-semibold text-[#F5F3F2]">
              Daily summary email
            </p>
            <p className="text-[12px] text-[#A8A1A2]">
              Receive a morning recap of new reports, creator applications, and campaign activity.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
          <span className="inline-flex items-center gap-1.5 text-[12px] text-[#A8A1A2]">
            <Clock size={14} className="text-[#D1687A]" />
            <span>Send at</span>
          </span>
          <input
            type="time"
            aria-label="Daily summary send time"
            disabled={!notifications.dailySummaryEnabled}
            value={notifications.dailySummaryTime}
            onChange={(e) => setDailySummaryTime(e.target.value)}
            className={`h-9 rounded-[10px] bg-[#0A0607] border border-[#261C1F] px-3 text-[12.5px] font-medium tabular-nums focus:outline-none focus:border-[#7A0B20] ${
              notifications.dailySummaryEnabled
                ? "text-[#F5F3F2]"
                : "text-[#8E8788] opacity-55 cursor-not-allowed"
            }`}
          />
        </div>
      </section>
    </div>
  );
}
