import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  CheckCircle2,
  Circle,
  Clock,
  Cloud,
  CloudDownload,
  CloudUpload,
  Compass,
  Download,
  Flame,
  FolderKanban,
  Home,
  Mail,
  MapPin,
  NotebookPen,
  Plus,
  RefreshCw,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  CalendarEvent,
  HabitItem,
  LifeOSData,
  NoteItem,
  Priority,
  ProjectCategory,
  SyncConfig,
  TaskItem,
  TaskStatus,
} from './types';
import {
  loadLocalData,
  loadSyncConfig,
  pullFromGitHubGist,
  pushToGitHubGist,
  saveLocalData,
  saveSyncConfig,
} from './utils/sync';

type TabKey = 'today' | 'calendar' | 'tasks' | 'life' | 'sync';

const CATEGORIES: ProjectCategory[] = ['نانو', 'عمل', 'شخصي', 'تعلم', 'صحة'];

const CATEGORY_COLORS: Record<ProjectCategory, string> = {
  نانو: 'bg-violet-500/20 text-violet-300 border-violet-500/30',
  عمل: 'bg-sky-500/20 text-sky-300 border-sky-500/30',
  شخصي: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
  تعلم: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
  صحة: 'bg-rose-500/20 text-rose-300 border-rose-500/30',
};

function todayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function daysBetween(fromISO: string, toISO: string): number {
  const a = new Date(fromISO + 'T00:00:00');
  const b = new Date(toISO + 'T00:00:00');
  return Math.ceil((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));
}

function formatArabicDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date(iso + 'T12:00:00'));
  } catch {
    return iso;
  }
}

export function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('today');
  const [data, setData] = useState<LifeOSData>(() => loadLocalData());
  const [syncConfig, setSyncConfig] = useState<SyncConfig>(() => loadSyncConfig());
  const [selectedDate, setSelectedDate] = useState<string>(todayISO());
  const [taskFilterCat, setTaskFilterCat] = useState<'الكل' | ProjectCategory>('الكل');
  const [syncMessage, setSyncMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  // Quick Add states
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskCat, setNewTaskCat] = useState<ProjectCategory>('نانو');
  const [newTaskPriority, setNewTaskPriority] = useState<Priority>('عالية');
  const [newTaskDate, setNewTaskDate] = useState<string>(todayISO());

  const [newEventTitle, setNewEventTitle] = useState('');
  const [newEventStart, setNewEventStart] = useState('18:00');
  const [newEventEnd, setNewEventEnd] = useState('19:30');
  const [newEventCat, setNewEventCat] = useState<ProjectCategory>('نانو');
  const [newEventLoc, setNewEventLoc] = useState('');

  const [newHabitTitle, setNewHabitTitle] = useState('');
  const [newNoteTitle, setNewNoteTitle] = useState('');
  const [newNoteContent, setNewNoteContent] = useState('');
  const [newNoteCat, setNewNoteCat] = useState<ProjectCategory>('شخصي');

  const today = todayISO();

  useEffect(() => {
    saveLocalData(data);
  }, [data]);

  useEffect(() => {
    saveSyncConfig(syncConfig);
  }, [syncConfig]);

  const nanoDaysLeft = useMemo(() => Math.max(0, daysBetween(today, '2027-02-15')), [today]);
  const officialDaysLeft = useMemo(() => Math.max(0, daysBetween(today, '2027-02-28')), [today]);

  const todayEvents = useMemo(
    () =>
      data.events
        .filter((e) => e.date === today)
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [data.events, today]
  );

  const selectedDateEvents = useMemo(
    () =>
      data.events
        .filter((e) => e.date === selectedDate)
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [data.events, selectedDate]
  );

  const todayTasks = useMemo(
    () => data.tasks.filter((t) => t.dueDate <= today && t.status !== 'مكتمل'),
    [data.tasks, today]
  );

  const filteredTasks = useMemo(() => {
    return data.tasks
      .filter((t) => (taskFilterCat === 'الكل' ? true : t.category === taskFilterCat))
      .sort((a, b) => {
        if (a.status === 'مكتمل' && b.status !== 'مكتمل') return 1;
        if (a.status !== 'مكتمل' && b.status === 'مكتمل') return -1;
        return a.dueDate.localeCompare(b.dueDate);
      });
  }, [data.tasks, taskFilterCat]);

  const nanoStats = useMemo(() => {
    const nanoTasks = data.tasks.filter((t) => t.category === 'نانو');
    const done = nanoTasks.filter((t) => t.status === 'مكتمل').length;
    return { total: nanoTasks.length, done };
  }, [data.tasks]);

  // Actions
  const updateData = (updater: (prev: LifeOSData) => LifeOSData) => {
    setData((prev) => ({
      ...updater(prev),
      updatedAt: new Date().toISOString(),
    }));
  };

  const cycleTaskStatus = (id: string) => {
    const order: TaskStatus[] = ['قيد الانتظار', 'جاري التنفيذ', 'مكتمل'];
    updateData((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => {
        if (t.id !== id) return t;
        const next = order[(order.indexOf(t.status) + 1) % order.length];
        return { ...t, status: next };
      }),
    }));
  };

  const addTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    const item: TaskItem = {
      id: `task-${Date.now()}`,
      title: newTaskTitle.trim(),
      category: newTaskCat,
      priority: newTaskPriority,
      status: 'قيد الانتظار',
      dueDate: newTaskDate || today,
      source: 'manual',
    };
    updateData((prev) => ({ ...prev, tasks: [item, ...prev.tasks] }));
    setNewTaskTitle('');
  };

  const deleteTask = (id: string) => {
    updateData((prev) => ({ ...prev, tasks: prev.tasks.filter((t) => t.id !== id) }));
  };

  const addEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEventTitle.trim()) return;
    const ev: CalendarEvent = {
      id: `ev-${Date.now()}`,
      title: newEventTitle.trim(),
      date: selectedDate,
      startTime: newEventStart,
      endTime: newEventEnd,
      category: newEventCat,
      location: newEventLoc.trim() || undefined,
    };
    updateData((prev) => ({ ...prev, events: [...prev.events, ev] }));
    setNewEventTitle('');
    setNewEventLoc('');
  };

  const deleteEvent = (id: string) => {
    updateData((prev) => ({ ...prev, events: prev.events.filter((ev) => ev.id !== id) }));
  };

  const toggleHabitToday = (id: string) => {
    updateData((prev) => ({
      ...prev,
      habits: prev.habits.map((h) => {
        if (h.id !== id) return h;
        const exists = h.completedDates.includes(today);
        const nextDates = exists
          ? h.completedDates.filter((d) => d !== today)
          : [...h.completedDates, today];
        return {
          ...h,
          completedDates: nextDates,
          streak: nextDates.length,
        };
      }),
    }));
  };

  const addHabit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHabitTitle.trim()) return;
    const h: HabitItem = {
      id: `hab-${Date.now()}`,
      title: newHabitTitle.trim(),
      targetDays: 'يومياً',
      completedDates: [],
      streak: 0,
    };
    updateData((prev) => ({ ...prev, habits: [...prev.habits, h] }));
    setNewHabitTitle('');
  };

  const addNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoteTitle.trim()) return;
    const n: NoteItem = {
      id: `note-${Date.now()}`,
      title: newNoteTitle.trim(),
      content: newNoteContent.trim(),
      category: newNoteCat,
      updatedAt: today,
    };
    updateData((prev) => ({ ...prev, notes: [n, ...prev.notes] }));
    setNewNoteTitle('');
    setNewNoteContent('');
  };

  const deleteNote = (id: string) => {
    updateData((prev) => ({ ...prev, notes: prev.notes.filter((n) => n.id !== id) }));
  };

  const handlePushSync = async () => {
    setIsSyncing(true);
    setSyncMessage(null);
    try {
      const res = await pushToGitHubGist(data, syncConfig);
      setSyncConfig((prev) => ({
        ...prev,
        gistId: res.gistId,
        lastSyncedAt: res.updatedAt,
      }));
      setSyncMessage({
        type: 'ok',
        text: `تم رفع بياناتك للسحابة بنجاح! Gist ID: ${res.gistId}`,
      });
    } catch (err) {
      setSyncMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'حدث خطأ أثناء المزامنة',
      });
    } finally {
      setIsSyncing(false);
    }
  };

  const handlePullSync = async () => {
    setIsSyncing(true);
    setSyncMessage(null);
    try {
      const remote = await pullFromGitHubGist(syncConfig);
      setData(remote);
      setSyncConfig((prev) => ({ ...prev, lastSyncedAt: new Date().toISOString() }));
      setSyncMessage({ type: 'ok', text: 'تم سحب أحدث البيانات من السحابة بنجاح!' });
    } catch (err) {
      setSyncMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'تعذر السحب من السحابة',
      });
    } finally {
      setIsSyncing(false);
    }
  };

  const handleExportJSON = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hayati-os-backup-${today}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as LifeOSData;
        if (parsed && Array.isArray(parsed.tasks)) {
          setData(parsed);
          setSyncMessage({ type: 'ok', text: 'تم استيراد النسخة الاحتياطية بنجاح!' });
        }
      } catch {
        setSyncMessage({ type: 'err', text: 'الملف غير صالح للاستيراد.' });
      }
    };
    reader.readAsText(file);
  };

  const navItems: { key: TabKey; label: string; icon: React.ReactNode }[] = [
    { key: 'today', label: 'اليوم', icon: <Home className="w-5 h-5" /> },
    { key: 'calendar', label: 'التقويم', icon: <CalendarIcon className="w-5 h-5" /> },
    { key: 'tasks', label: 'المهام', icon: <FolderKanban className="w-5 h-5" /> },
    { key: 'life', label: 'حياتي', icon: <NotebookPen className="w-5 h-5" /> },
    { key: 'sync', label: 'المزامنة', icon: <Cloud className="w-5 h-5" /> },
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 md:right-0 bg-slate-900/90 border-l border-slate-800 p-5 justify-between">
        <div>
          <div className="flex items-center gap-3 mb-8">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-violet-600 to-fuchsia-600 flex items-center justify-center font-extrabold text-lg shadow-lg shadow-violet-900/40">
              ح
            </div>
            <div>
              <h1 className="font-extrabold text-lg leading-tight">حياتي OS</h1>
              <p className="text-xs text-slate-400">أندرويد + كمبيوتر + AI</p>
            </div>
          </div>

          <nav className="space-y-1.5">
            {navItems.map((item) => {
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  onClick={() => setActiveTab(item.key)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition ${
                    active
                      ? 'bg-violet-600 text-white shadow-md shadow-violet-900/40'
                      : 'text-slate-300 hover:bg-slate-800/70'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="rounded-2xl bg-violet-950/50 border border-violet-500/20 p-3.5 text-xs space-y-1">
          <div className="flex items-center justify-between text-violet-300 font-bold">
            <span>مسابقة نانو</span>
            <span>{nanoDaysLeft} يوم</span>
          </div>
          <p className="text-slate-400">الإغلاق الداخلي: 15 فبراير</p>
          <p className="text-slate-500">النهائي الرسمي: {officialDaysLeft} يوم</p>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 md:mr-64 pb-24 md:pb-8">
        {/* Top Mobile Header */}
        <header className="sticky top-0 z-20 backdrop-blur-md bg-slate-950/85 border-b border-slate-800/80 px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="md:hidden w-8 h-8 rounded-xl bg-gradient-to-br from-violet-600 to-fuchsia-600 flex items-center justify-center font-extrabold text-sm">
              ح
            </div>
            <div>
              <h2 className="font-bold text-base">
                {navItems.find((n) => n.key === activeTab)?.label}
              </h2>
              <p className="text-[11px] text-slate-400">{formatArabicDate(today)}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs bg-violet-500/15 text-violet-300 border border-violet-500/30 px-2.5 py-1 rounded-full">
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI متصل</span>
            </span>
          </div>
        </header>

        <div className="max-w-4xl mx-auto p-4 space-y-5">
          {/* TAB 1: TODAY COMMAND CENTER */}
          {activeTab === 'today' && (
            <>
              {/* Hero Summary Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="col-span-2 sm:col-span-1 rounded-2xl bg-gradient-to-br from-violet-600/30 to-fuchsia-600/15 border border-violet-500/30 p-4">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs text-violet-200 font-semibold">مسابقة نانو (15 فبراير)</span>
                    <Compass className="w-4 h-4 text-violet-300" />
                  </div>
                  <div className="text-2xl font-extrabold text-white">{nanoDaysLeft} يوم متبقي</div>
                  <div className="text-xs text-slate-300 mt-1">
                    المهام المنجزة: {nanoStats.done} / {nanoStats.total}
                  </div>
                </div>

                <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
                  <div className="text-xs text-slate-400 mb-1">مواعيد النهارده</div>
                  <div className="text-2xl font-extrabold text-sky-400">{todayEvents.length}</div>
                  <div className="text-xs text-slate-500 mt-1">بلوك زمني مجدول</div>
                </div>

                <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
                  <div className="text-xs text-slate-400 mb-1">مهام مستحقة اليوم</div>
                  <div className="text-2xl font-extrabold text-amber-400">{todayTasks.length}</div>
                  <div className="text-xs text-slate-500 mt-1">مهمة مفتوحة</div>
                </div>
              </div>

              {/* Today's Schedule */}
              <section className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-sm flex items-center gap-2">
                    <Clock className="w-4 h-4 text-violet-400" />
                    جدول مواعيد النهارده
                  </h3>
                  <button
                    onClick={() => setActiveTab('calendar')}
                    className="text-xs text-violet-400 hover:underline"
                  >
                    عرض التقويم
                  </button>
                </div>

                {todayEvents.length === 0 ? (
                  <p className="text-xs text-slate-500 py-2">لا توجد مواعيد مسجلة لليوم. أضف موعداً من تبويب التقويم.</p>
                ) : (
                  <div className="space-y-2">
                    {todayEvents.map((ev) => (
                      <div
                        key={ev.id}
                        className="flex items-center justify-between gap-3 rounded-xl bg-slate-950/70 border border-slate-800/90 p-3"
                      >
                        <div className="space-y-0.5">
                          <div className="font-semibold text-sm">{ev.title}</div>
                          <div className="flex items-center gap-2 text-xs text-slate-400">
                            <span>
                              {ev.startTime} – {ev.endTime}
                            </span>
                            {ev.location && (
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="w-3 h-3" /> {ev.location}
                              </span>
                            )}
                          </div>
                        </div>
                        <span className={`text-[11px] px-2 py-0.5 rounded-full border ${CATEGORY_COLORS[ev.category]}`}>
                          {ev.category}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Priority Tasks Today */}
              <section className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-sm">أهم المهام المطلوبة الآن</h3>
                  <button
                    onClick={() => setActiveTab('tasks')}
                    className="text-xs text-violet-400 hover:underline"
                  >
                    كل المهام
                  </button>
                </div>
                {todayTasks.length === 0 ? (
                  <p className="text-xs text-emerald-400 py-2">عاش! أنجزت كل مهام اليوم 🎉</p>
                ) : (
                  <div className="space-y-2">
                    {todayTasks.slice(0, 5).map((t) => (
                      <button
                        key={t.id}
                        onClick={() => cycleTaskStatus(t.id)}
                        className="w-full text-right flex items-center justify-between gap-3 rounded-xl bg-slate-950/70 border border-slate-800 p-3 hover:border-violet-500/40 transition"
                      >
                        <div className="flex items-center gap-2.5">
                          <Circle className="w-4 h-4 text-violet-400 shrink-0" />
                          <div>
                            <div className="text-sm font-medium">{t.title}</div>
                            <div className="text-[11px] text-slate-400">
                              {t.status} • {t.dueDate}
                            </div>
                          </div>
                        </div>
                        <span className={`text-[11px] px-2 py-0.5 rounded-full border shrink-0 ${CATEGORY_COLORS[t.category]}`}>
                          {t.category}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </section>

              {/* Daily Habits */}
              <section className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4 space-y-3">
                <h3 className="font-bold text-sm flex items-center gap-2">
                  <Flame className="w-4 h-4 text-orange-400" />
                  عادات النهارده
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {data.habits.map((h) => {
                    const done = h.completedDates.includes(today);
                    return (
                      <button
                        key={h.id}
                        onClick={() => toggleHabitToday(h.id)}
                        className={`flex items-center justify-between rounded-xl p-3 border text-right transition ${
                          done
                            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                            : 'bg-slate-950/70 border-slate-800 text-slate-200'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          {done ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                          ) : (
                            <Circle className="w-4 h-4 text-slate-500 shrink-0" />
                          )}
                          <span className="text-xs font-semibold">{h.title}</span>
                        </div>
                        <span className="text-[11px] text-slate-400">{h.streak} يوم</span>
                      </button>
                    );
                  })}
                </div>
              </section>
            </>
          )}

          {/* TAB 2: CALENDAR & SCHEDULE */}
          {activeTab === 'calendar' && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
                <label className="block text-xs text-slate-400 font-semibold">اختر اليوم لعرض أو إضافة المواعيد:</label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
                  />
                  <button
                    onClick={() => setSelectedDate(today)}
                    className="px-3 py-2 rounded-xl bg-violet-600/20 text-violet-300 border border-violet-500/30 text-xs font-semibold"
                  >
                    العودة لليوم
                  </button>
                </div>
                <p className="text-xs text-violet-300 font-semibold">{formatArabicDate(selectedDate)}</p>
              </div>

              {/* Add Event Form */}
              <form onSubmit={addEvent} className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
                <h3 className="font-bold text-sm flex items-center gap-2">
                  <Plus className="w-4 h-4 text-violet-400" />
                  إضافة موعد جديد في هذا اليوم
                </h3>
                <input
                  type="text"
                  placeholder="عنوان الموعد (مثلاً: مكالمة عمل، مذاكرة، مسابقة نانو...)"
                  value={newEventTitle}
                  onChange={(e) => setNewEventTitle(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm"
                />
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div>
                    <label className="text-[11px] text-slate-400">من</label>
                    <input
                      type="time"
                      value={newEventStart}
                      onChange={(e) => setNewEventStart(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-400">إلى</label>
                    <input
                      type="time"
                      value={newEventEnd}
                      onChange={(e) => setNewEventEnd(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-400">التصنيف</label>
                    <select
                      value={newEventCat}
                      onChange={(e) => setNewEventCat(e.target.value as ProjectCategory)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-2 text-xs"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-400">المكان</label>
                    <input
                      type="text"
                      placeholder="اختياري"
                      value={newEventLoc}
                      onChange={(e) => setNewEventLoc(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-2 text-xs"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-sm font-bold transition"
                >
                  حفظ الموعد
                </button>
              </form>

              {/* Events List */}
              <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-2.5">
                <h3 className="font-bold text-sm">مواعيد {formatArabicDate(selectedDate)}</h3>
                {selectedDateEvents.length === 0 ? (
                  <p className="text-xs text-slate-500 py-3">لا توجد مواعيد مسجلة في هذا اليوم.</p>
                ) : (
                  selectedDateEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex items-center justify-between gap-3 rounded-xl bg-slate-950 border border-slate-800 p-3"
                    >
                      <div>
                        <div className="font-semibold text-sm">{ev.title}</div>
                        <div className="text-xs text-slate-400">
                          {ev.startTime} – {ev.endTime} {ev.location ? `• ${ev.location}` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`text-[11px] px-2 py-0.5 rounded-full border ${CATEGORY_COLORS[ev.category]}`}>
                          {ev.category}
                        </span>
                        <button
                          onClick={() => deleteEvent(ev.id)}
                          className="p-1.5 text-slate-500 hover:text-rose-400"
                          title="حذف"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB 3: TASKS & PROJECTS */}
          {activeTab === 'tasks' && (
            <div className="space-y-4">
              {/* Add Task */}
              <form onSubmit={addTask} className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
                <h3 className="font-bold text-sm flex items-center gap-2">
                  <Plus className="w-4 h-4 text-violet-400" />
                  إضافة مهمة جديدة
                </h3>
                <input
                  type="text"
                  placeholder="اكتب المهمة المطلوبة..."
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm"
                />
                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={newTaskCat}
                    onChange={(e) => setNewTaskCat(e.target.value as ProjectCategory)}
                    className="bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-2 text-xs"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <select
                    value={newTaskPriority}
                    onChange={(e) => setNewTaskPriority(e.target.value as Priority)}
                    className="bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-2 text-xs"
                  >
                    <option value="عالية">أولوية عالية</option>
                    <option value="متوسطة">متوسطة</option>
                    <option value="منخفضة">منخفضة</option>
                  </select>
                  <input
                    type="date"
                    value={newTaskDate}
                    onChange={(e) => setNewTaskDate(e.target.value)}
                    className="bg-slate-950 border border-slate-700 rounded-xl px-2 py-2 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-sm font-bold transition"
                >
                  إضافة المهمة
                </button>
              </form>

              {/* Category Filter */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {(['الكل', ...CATEGORIES] as const).map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setTaskFilterCat(cat)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold shrink-0 border transition ${
                      taskFilterCat === cat
                        ? 'bg-violet-600 border-violet-500 text-white'
                        : 'bg-slate-900 border-slate-800 text-slate-300'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {/* Tasks List */}
              <div className="space-y-2">
                {filteredTasks.map((t) => {
                  const isDone = t.status === 'مكتمل';
                  return (
                    <div
                      key={t.id}
                      className={`rounded-2xl border p-3.5 flex items-start justify-between gap-3 ${
                        isDone
                          ? 'bg-slate-900/40 border-slate-800/60 opacity-70'
                          : 'bg-slate-900 border-slate-800'
                      }`}
                    >
                      <button
                        onClick={() => cycleTaskStatus(t.id)}
                        className="flex items-start gap-3 text-right flex-1"
                      >
                        {isDone ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-400 mt-0.5 shrink-0" />
                        ) : (
                          <Circle className="w-5 h-5 text-violet-400 mt-0.5 shrink-0" />
                        )}
                        <div className="space-y-1">
                          <div className={`text-sm font-semibold ${isDone ? 'line-through text-slate-400' : ''}`}>
                            {t.title}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                            <span className={`px-2 py-0.5 rounded-full border ${CATEGORY_COLORS[t.category]}`}>
                              {t.category}
                            </span>
                            <span>{t.status}</span>
                            <span>• {t.dueDate}</span>
                            {t.estHours && <span>• {t.estHours}</span>}
                          </div>
                          {t.notes && <p className="text-xs text-slate-400 pt-0.5">{t.notes}</p>}
                        </div>
                      </button>
                      <button
                        onClick={() => deleteTask(t.id)}
                        className="p-1.5 text-slate-500 hover:text-rose-400 shrink-0"
                        title="حذف"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 4: HABITS & NOTES */}
          {activeTab === 'life' && (
            <div className="space-y-5">
              {/* Habits */}
              <section className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
                <h3 className="font-bold text-sm flex items-center gap-2">
                  <Flame className="w-4 h-4 text-orange-400" />
                  العادات والروتين اليومي
                </h3>
                <form onSubmit={addHabit} className="flex gap-2">
                  <input
                    type="text"
                    placeholder="أضف عادة يومية جديدة..."
                    value={newHabitTitle}
                    onChange={(e) => setNewHabitTitle(e.target.value)}
                    className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-violet-600 text-xs font-bold shrink-0"
                  >
                    إضافة
                  </button>
                </form>
                <div className="space-y-2">
                  {data.habits.map((h) => {
                    const done = h.completedDates.includes(today);
                    return (
                      <button
                        key={h.id}
                        onClick={() => toggleHabitToday(h.id)}
                        className={`w-full flex items-center justify-between p-3 rounded-xl border text-right ${
                          done
                            ? 'bg-emerald-500/15 border-emerald-500/40'
                            : 'bg-slate-950 border-slate-800'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          {done ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                          ) : (
                            <Circle className="w-4 h-4 text-slate-500" />
                          )}
                          <span className="text-sm font-medium">{h.title}</span>
                        </div>
                        <span className="text-xs text-slate-400">{h.streak} يوم</span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Notes */}
              <section className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
                <h3 className="font-bold text-sm flex items-center gap-2">
                  <NotebookPen className="w-4 h-4 text-violet-400" />
                  المفكرة وقاعدة المعرفة الشخصية
                </h3>
                <form onSubmit={addNote} className="space-y-2">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="عنوان الملاحظة أو الفكرة..."
                      value={newNoteTitle}
                      onChange={(e) => setNewNoteTitle(e.target.value)}
                      className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm"
                    />
                    <select
                      value={newNoteCat}
                      onChange={(e) => setNewNoteCat(e.target.value as ProjectCategory)}
                      className="bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-2 text-xs"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <textarea
                    rows={3}
                    placeholder="التفاصيل أو الروابط..."
                    value={newNoteContent}
                    onChange={(e) => setNewNoteContent(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-violet-600 text-xs font-bold"
                  >
                    حفظ الملاحظة
                  </button>
                </form>

                <div className="space-y-2.5 pt-2">
                  {data.notes.map((n) => (
                    <div key={n.id} className="rounded-xl bg-slate-950 border border-slate-800 p-3.5 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-sm">{n.title}</span>
                        <div className="flex items-center gap-2">
                          <span className={`text-[11px] px-2 py-0.5 rounded-full border ${CATEGORY_COLORS[n.category]}`}>
                            {n.category}
                          </span>
                          <button
                            onClick={() => deleteNote(n.id)}
                            className="text-slate-500 hover:text-rose-400"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                      <p className="text-xs text-slate-300 whitespace-pre-line leading-relaxed">{n.content}</p>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {/* TAB 5: SYNC & INTEGRATIONS */}
          {activeTab === 'sync' && (
            <div className="space-y-4">
              {/* Connected Accounts Status */}
              <section className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
                <h3 className="font-bold text-sm flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-violet-400" />
                  حالة الاتصال مع المساعد الذكي وحسابات جوجل
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Mail className="w-4 h-4 text-emerald-400" />
                      <div>
                        <div className="font-bold text-emerald-200">Gmail</div>
                        <div className="text-slate-400">nourmono15@gmail.com</div>
                      </div>
                    </div>
                    <span className="text-emerald-400 font-bold">متصل ✓</span>
                  </div>

                  <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Cloud className="w-4 h-4 text-emerald-400" />
                      <div>
                        <div className="font-bold text-emerald-200">GitHub Cloud Sync</div>
                        <div className="text-slate-400">normono15</div>
                      </div>
                    </div>
                    <span className="text-emerald-400 font-bold">متصل ✓</span>
                  </div>

                  <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 flex items-center justify-between">
                    <div>
                      <div className="font-bold text-amber-200">Google Calendar</div>
                      <div className="text-slate-400">فعّله من Plugins Manager</div>
                    </div>
                    <span className="text-amber-300 font-semibold">بانتظار الدخول</span>
                  </div>

                  <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 flex items-center justify-between">
                    <div>
                      <div className="font-bold text-amber-200">Google Drive</div>
                      <div className="text-slate-400">فعّله من Plugins Manager</div>
                    </div>
                    <span className="text-amber-300 font-semibold">بانتظار الدخول</span>
                  </div>
                </div>
              </section>

              {/* Cloud Sync between Android, PC & AI */}
              <section className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
                <h3 className="font-bold text-sm flex items-center gap-2">
                  <RefreshCw className="w-4 h-4 text-violet-400" />
                  المزامنة الفورية بين الأندرويد والكمبيوتر والمساعد الذكي
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  عند ربط GitHub Gist خاص بك، يتم حفظ كل مواعيدك ومهامك في ملف سحابي خاص، بحيث يقرأه الأندرويد والكمبيوتر وأنا كمساعدك الذكي في نفس اللحظة.
                </p>
                <div className="space-y-2">
                  <input
                    type="password"
                    placeholder="GitHub Personal Access Token (بصلاحية gist)"
                    value={syncConfig.githubToken}
                    onChange={(e) => setSyncConfig((p) => ({ ...p, githubToken: e.target.value }))}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Gist ID (يُنشأ تلقائياً عند أول رفع)"
                    value={syncConfig.gistId}
                    onChange={(e) => setSyncConfig((p) => ({ ...p, gistId: e.target.value }))}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={handlePushSync}
                    disabled={isSyncing}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-bold disabled:opacity-50"
                  >
                    <CloudUpload className="w-4 h-4" />
                    رفع للسحابة الآن
                  </button>
                  <button
                    onClick={handlePullSync}
                    disabled={isSyncing}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold disabled:opacity-50"
                  >
                    <CloudDownload className="w-4 h-4" />
                    سحب من السحابة
                  </button>
                </div>
                {syncMessage && (
                  <div
                    className={`text-xs p-2.5 rounded-xl border ${
                      syncMessage.type === 'ok'
                        ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                        : 'bg-rose-500/15 border-rose-500/30 text-rose-300'
                    }`}
                  >
                    {syncMessage.text}
                  </div>
                )}
              </section>

              {/* Backup & Android Install Guide */}
              <section className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
                <h3 className="font-bold text-sm flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-violet-400" />
                  تثبيت التطبيق على الأندرويد + النسخ الاحتياطي
                </h3>
                <ol className="text-xs text-slate-300 space-y-1.5 list-decimal list-inside">
                  <li>افتح رابط التطبيق على متصفح Chrome في موبايلك الأندرويد.</li>
                  <li>اضغط على قائمة الثلاث نقط (⋮) واختر <strong>الإضافة إلى الشاشة الرئيسية / Install App</strong>.</li>
                  <li>هيظهر كأيقونة تطبيق مستقل على موبايلك وبيشتغل بملء الشاشة.</li>
                </ol>
                <div className="flex flex-wrap gap-2 pt-2">
                  <button
                    onClick={handleExportJSON}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 text-xs font-semibold"
                  >
                    <Download className="w-4 h-4" />
                    تصدير نسخة احتياطية (JSON)
                  </button>
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 text-xs font-semibold cursor-pointer">
                    <Upload className="w-4 h-4" />
                    استيراد نسخة (JSON)
                    <input type="file" accept="application/json" onChange={handleImportJSON} className="hidden" />
                  </label>
                </div>
              </section>
            </div>
          )}
        </div>
      </main>

      {/* Mobile Bottom Navigation (Android-first) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-slate-900/95 backdrop-blur-md border-t border-slate-800 px-2 py-1.5 flex items-center justify-around">
        {navItems.map((item) => {
          const active = activeTab === item.key;
          return (
            <button
              key={item.key}
              onClick={() => setActiveTab(item.key)}
              className={`flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl text-[11px] font-semibold transition ${
                active ? 'text-violet-400 bg-violet-500/10' : 'text-slate-400'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

export default App;
