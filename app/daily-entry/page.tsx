"use client";

import { Suspense, useState } from "react";
import { format, startOfWeek } from "date-fns";
import { PageHeader } from "@/components/page-header";
import { WeekPicker } from "@/components/week-picker";
import { DayPicker } from "@/components/day-picker";
import { useTabParam } from "@/lib/use-tab-param";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DailyTab } from "./daily-tab";
import { WeeklyTab } from "./weekly-tab";

const tabIds = ["daily", "weekly"] as const;
type Tab = (typeof tabIds)[number];

const tabs: Array<{ id: Tab; label: string }> = [
  { id: "daily", label: "Daily Entry" },
  { id: "weekly", label: "Weekly Entry" },
];

export default function LogWorkPage() {
  return (
    <Suspense>
      <LogWork />
    </Suspense>
  );
}

function LogWork() {
  const [activeTab, setActiveTab] = useTabParam(tabIds, "daily");
  const [weekMonday, setWeekMonday] = useState(() =>
    format(startOfWeek(new Date(), { weekStartsOn: 1 }), "yyyy-MM-dd")
  );
  const [day, setDay] = useState(() => format(new Date(), "yyyy-MM-dd"));
  // Unsaved edits in whichever tab is open; checked before switching day, week or tab.
  const [hasUnsaved, setHasUnsaved] = useState(false);

  function confirmDiscard() {
    return !hasUnsaved || confirm("You have unsaved changes. Discard them?");
  }

  function changeDay(next: string) {
    if (!confirmDiscard()) return;
    setHasUnsaved(false);
    setDay(next);
  }

  function changeWeek(monday: string) {
    if (!confirmDiscard()) return;
    setHasUnsaved(false);
    setWeekMonday(monday);
  }

  function changeTab(tab: Tab) {
    if (tab === activeTab) return;
    if (!confirmDiscard()) return;
    setHasUnsaved(false);
    setActiveTab(tab);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Log Work"
        description="Log work by day or fill in the whole week."
      >
        {activeTab === "weekly" ? (
          <WeekPicker value={weekMonday} onChange={changeWeek} />
        ) : (
          <DayPicker value={day} onChange={changeDay} />
        )}
      </PageHeader>

      <Tabs value={activeTab} onValueChange={(value) => changeTab(value as Tab)}>
        <TabsList>
          {tabs.map((tab) => (
            <TabsTrigger key={tab.id} value={tab.id} data-testid={`tab-${tab.id}`}>
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="daily" className="mt-6">
          <DailyTab date={day} onUnsavedChange={setHasUnsaved} />
        </TabsContent>
        <TabsContent value="weekly" className="mt-6">
          <WeeklyTab monday={weekMonday} onUnsavedChange={setHasUnsaved} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
