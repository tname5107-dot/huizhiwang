// LearningReminderList — 提醒时间线，支持标记已读/关闭
import { useEffect } from 'react'
import { Check, X } from 'lucide-react'
import { useAgentStore } from '@/store/agentStore'
import { AGENT_REMINDER_ICONS } from '@/types'

export function LearningReminderList() {
  const { reminders, remindersLoading, fetchReminders, markReminderRead, dismissReminder } = useAgentStore()

  useEffect(() => {
    fetchReminders().catch(() => {})
  }, [fetchReminders])

  return (
    <div className="rounded-xl border border-border/60 bg-card p-5">
      <h3 className="text-sm font-heading font-medium mb-4">🔔 学习提醒</h3>

      {remindersLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-16 rounded-lg bg-muted/50 animate-pulse" />
          ))}
        </div>
      ) : reminders.length === 0 ? (
        <p className="text-sm text-muted-foreground/60">暂无提醒</p>
      ) : (
        <div className="space-y-2.5">
          {reminders.map((reminder) => (
            <div
              key={reminder.id}
              className={`rounded-lg border p-3 transition-all ${
                reminder.isRead
                  ? 'border-border/30 bg-muted/20'
                  : 'border-primary/15 bg-primary/5'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2 min-w-0">
                  <span className="text-sm shrink-0 mt-0.5">
                    {AGENT_REMINDER_ICONS[reminder.type] || '📌'}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{reminder.title}</p>
                    <p className="text-xs text-muted-foreground/70 mt-0.5 line-clamp-2">{reminder.body}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {!reminder.isRead && (
                    <button
                      onClick={() => markReminderRead(reminder.id).catch(() => {})}
                      className="p-1 rounded hover:bg-chart-3/10 text-chart-3/70 transition-colors"
                      title="标记已读"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    onClick={() => dismissReminder(reminder.id).catch(() => {})}
                    className="p-1 rounded hover:bg-destructive/10 text-muted-foreground/50 hover:text-destructive/70 transition-colors"
                    title="关闭"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
