"use client";
import { usePathname, useRouter } from "next/navigation";
import DashboardLayout from "@/components/layout/DashboardLayout";

const TABS = [
  { path: "/settings/profile", label: "Profile" },
  { path: "/settings/billing", label: "Billing" },
  { path: "/settings/integrations", label: "Integrations" },
  { path: "/settings/notifications", label: "Notifications" },
];

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  return (
    <DashboardLayout>
      <div className="p-6">
        <div className="flex gap-1 mb-6 border-b" style={{ borderColor: "var(--border-subtle)" }}>
          {TABS.map(t => (
            <button key={t.path} onClick={() => router.push(t.path)} className="tab" style={{ color: pathname === t.path ? "var(--brand-600)" : undefined, borderBottomColor: pathname === t.path ? "var(--brand-500)" : "transparent" }}>
              {t.label}
            </button>
          ))}
        </div>
        {children}
      </div>
    </DashboardLayout>
  );
}
