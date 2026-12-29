import { useState, useEffect, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import { BrushRevealHeading } from '@/animations'
import { Flame, CalendarCheck, Zap, TrendingUp, Loader2, Sparkles, Trophy, Target } from 'lucide-react'

interface WeekDay {
  label: string
  date: string
  checked: boolean
  isToday: boolean
}

interface HeatmapCell {
  date: string
  count: number
}

interface StreakData {
  currentStreak: number
  longestStreak: number
  totalCheckins: number
  todayCheckedIn: boolean
  weekDays: WeekDay[]
  heatmapData: HeatmapCell[]
}

export function StreakPage() {
  const [data, setData] = useState<StreakData | null>(null)
  const [loading, setLoading] = useState(true)
  const [checkingIn, setCheckingIn] = useState(false)
  const [error, setError] = useState('')
  const [showConfetti, setShowConfetti] = useState(false)

  const loadData = useCallback(() => {
    setLoading(true)
    fetch('/api/streak')
      .then(r => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        return r.json()
      })
      .then(setData)
      .catch(err => { console.error('Failed to load streak:', err); setError('获取打卡数据失败') })
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => { loadData() }, [loadData])

  const handleCheckin = async () => {
    if (checkingIn || data?.todayCheckedIn) return
    setCheckingIn(true)
    try {
      const res = await fetch('/api/streak/checkin', { method: 'POST' })
      if (res.ok) {
        setShowConfetti(true)
        setTimeout(() => setShowConfetti(false), 2000)
        loadData()
      }
    } catch (err) {
      console.error('Checkin failed:', err)
    } finally {
      setCheckingIn(false)
    }
  }

  // Build heatmap data grid
  const buildHeatmapGrid = (data: HeatmapCell[]) => {
    const today = new Date()
    const cells: { date: string; count: number; month: number; day: number }[] = []
    const dataMap = new Map(data.map(d => [d.date, d.count]))

    for (let i = 364; i >= 0; i--) {
      const d = new Date(today)
      d.setDate(d.getDate() - i)
      const dateStr = d.toISOString().slice(0, 10)
      cells.push({
        date: dateStr,
        count: dataMap.get(dateStr) || 0,
        month: d.getMonth(),
        day: d.getDay(),
      })
    }
    return cells
  }

  const getHeatColor = (count: number) => {
    if (count === 0) return 'bg-secondary'
    if (count === 1) return 'bg-primary/20'
    return 'bg-primary/50'
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
          <span className="text-sm text-muted-foreground font-mono">加载打卡数据...</span>
        </div>
      </div>
    )
  }

  if (error && !data) {
    return (
      <div className="flex items-center justify-center py-32">
        <div className="text-center space-y-4">
          <p className="text-sm text-muted-foreground">{error}</p>
          <Button variant="outline" onClick={loadData}>重试</Button>
        </div>
      </div>
    )
  }

  const { currentStreak, longestStreak, totalCheckins, todayCheckedIn, weekDays, heatmapData } = data || {
    currentStreak: 0, longestStreak: 0, totalCheckins: 0, todayCheckedIn: false, weekDays: [], heatmapData: [],
  }

  const heatGrid = buildHeatmapGrid(heatmapData)
  const monthLabels = getMonthLabels(heatGrid)

  return (
    <div className="min-h-screen bg-background">
      {/* Hero Section */}
      <section className="relative pt-16 pb-8 px-4 text-center overflow-hidden">
        {/* Background glow */}
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[500px] h-[300px] pointer-events-none"
          style={{
            background: todayCheckedIn
              ? 'radial-gradient(ellipse at center, rgba(249,115,22,0.08) 0%, transparent 70%)'
              : 'radial-gradient(ellipse at center, rgba(37,99,235,0.06) 0%, transparent 70%)',
          }}
        />

        {/* Confetti burst on check-in */}
        {showConfetti && (
          <div className="absolute inset-0 pointer-events-none z-10">
            {Array.from({ length: 30 }).map((_, i) => (
              <div
                key={i}
                className="absolute w-2 h-2 rounded-full animate-bounce"
                style={{
                  left: `${Math.random() * 100}%`,
                  top: `${Math.random() * 60}%`,
                  background: ['#f97316', '#ef4444', '#3b82f6', '#06b6d4', '#8b5cf6'][i % 5],
                  animationDelay: `${Math.random() * 0.5}s`,
                  animationDuration: `${1 + Math.random() * 1.5}s`,
                }}
              />
            ))}
          </div>
        )}

        <div className="relative max-w-2xl mx-auto">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-orange-200 bg-orange-50 mb-6">
            <Flame className="w-3.5 h-3.5 text-orange-500" />
            <span className="text-[0.65rem] font-mono tracking-[0.2em] text-orange-600 uppercase">
              Daily Streak
            </span>
          </div>

          <BrushRevealHeading as="h1" className="mb-3">
            <span className="text-4xl md:text-5xl font-bold font-mono text-foreground tracking-tight">
              学习打卡
            </span>
          </BrushRevealHeading>

          <p className="text-sm text-muted-foreground mb-8 font-mono">
            坚持每天学习，积少成多
          </p>

          {/* Big Streak Number */}
          <div className="mb-8">
            <div className="flex items-center justify-center gap-2 mb-1">
              <Flame className={cn(
                'w-10 h-10',
                currentStreak > 0 ? 'text-orange-500' : 'text-muted-foreground/30',
              )} />
              <span className="text-7xl md:text-8xl font-bold font-mono text-foreground tracking-tighter">
                {currentStreak}
              </span>
            </div>
            <p className="text-sm text-muted-foreground font-mono">
              连续打卡天
            </p>
          </div>

          {/* Check-in Button */}
          <div className="mb-6">
            <Button
              onClick={handleCheckin}
              disabled={todayCheckedIn || checkingIn}
              variant={todayCheckedIn ? 'outline' : 'vermilion'}
              size="lg"
              className={cn(
                'rounded-xl px-10 py-6 text-base font-mono tracking-wider gap-2',
                todayCheckedIn
                  ? 'border-orange-200 text-orange-600 bg-orange-50 hover:bg-orange-100'
                  : 'shadow-lg shadow-orange-500/20',
              )}
            >
              {checkingIn ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : todayCheckedIn ? (
                <>
                  <CalendarCheck className="w-5 h-5" />
                  今日已打卡
                </>
              ) : (
                <>
                  <Zap className="w-5 h-5" />
                  今日打卡
                </>
              )}
            </Button>
          </div>
        </div>
      </section>

      {/* Stats Cards */}
      <section className="max-w-4xl mx-auto px-4 mb-8">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Card className="bg-card shadow-sm">
            <CardContent className="p-4 text-center">
              <Flame className="w-5 h-5 text-orange-500 mx-auto mb-1" />
              <p className="text-2xl font-bold font-mono text-foreground">{currentStreak}</p>
              <p className="text-[0.6rem] text-muted-foreground font-mono tracking-wider">当前连胜</p>
            </CardContent>
          </Card>
          <Card className="bg-card shadow-sm">
            <CardContent className="p-4 text-center">
              <Trophy className="w-5 h-5 text-amber-500 mx-auto mb-1" />
              <p className="text-2xl font-bold font-mono text-foreground">{longestStreak}</p>
              <p className="text-[0.6rem] text-muted-foreground font-mono tracking-wider">最长连胜</p>
            </CardContent>
          </Card>
          <Card className="bg-card shadow-sm">
            <CardContent className="p-4 text-center">
              <Target className="w-5 h-5 text-primary mx-auto mb-1" />
              <p className="text-2xl font-bold font-mono text-foreground">{totalCheckins}</p>
              <p className="text-[0.6rem] text-muted-foreground font-mono tracking-wider">累计天数</p>
            </CardContent>
          </Card>
          <Card className="bg-card shadow-sm">
            <CardContent className="p-4 text-center">
              <TrendingUp className="w-5 h-5 text-jade mx-auto mb-1" />
              <p className="text-2xl font-bold font-mono text-foreground">
                {totalCheckins > 0 ? Math.round((totalCheckins / 365) * 100) : 0}%
              </p>
              <p className="text-[0.6rem] text-muted-foreground font-mono tracking-wider">年度打卡率</p>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Weekly Circle */}
      <section className="max-w-lg mx-auto px-4 mb-8">
        <Card className="bg-card shadow-sm">
          <CardContent className="p-5">
            <h3 className="text-sm font-semibold text-foreground font-mono mb-4 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-primary" />
              本周打卡
            </h3>
            <div className="flex justify-between">
              {weekDays.map((day, i) => (
                <div key={i} className="flex flex-col items-center gap-2">
                  <div
                    className={cn(
                      'w-12 h-12 rounded-full border-2 flex items-center justify-center transition-all duration-300',
                      day.checked
                        ? 'bg-gradient-to-br from-primary to-cyan-400 border-transparent shadow-[0_0_12px_rgba(59,130,246,0.3)]'
                        : day.isToday
                          ? 'border-primary/40 bg-primary/5'
                          : 'border-border bg-muted/30',
                    )}
                  >
                    {day.checked && <CalendarCheck className="w-5 h-5 text-white" />}
                    {!day.checked && (
                      <span className={cn(
                        'text-sm font-mono',
                        day.isToday ? 'text-primary font-bold' : 'text-muted-foreground',
                      )}>
                        {i + 1}
                      </span>
                    )}
                  </div>
                  <span className={cn(
                    'text-[0.6rem] font-mono tracking-wider',
                    day.isToday ? 'text-primary font-semibold' : 'text-muted-foreground/60',
                  )}>
                    {day.label}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Heatmap Calendar */}
      <section className="max-w-4xl mx-auto px-4 pb-16">
        <Card className="bg-card shadow-sm overflow-hidden">
          <CardContent className="p-5">
            <h3 className="text-sm font-semibold text-foreground font-mono mb-4 flex items-center gap-2">
              <CalendarCheck className="w-4 h-4 text-primary" />
              年度热力图
            </h3>

            <div className="overflow-x-auto">
              {/* Month labels */}
              <div className="flex mb-1 ml-8">
                {monthLabels.map((m, i) => (
                  <span
                    key={i}
                    className="text-[0.55rem] text-muted-foreground font-mono"
                    style={{ width: `${m.width}px` }}
                  >
                    {m.label}
                  </span>
                ))}
              </div>

              <div className="flex">
                {/* Day labels */}
                <div className="flex flex-col gap-[1px] mr-1 shrink-0">
                  {['一', '', '三', '', '五', '', '日'].map((label, i) => (
                    <span
                      key={i}
                      className="text-[0.5rem] text-muted-foreground/60 font-mono h-[11px] leading-[11px]"
                    >
                      {label}
                    </span>
                  ))}
                </div>

                {/* Heatmap grid */}
                <div className="flex flex-wrap gap-[1px]"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: `repeat(${Math.ceil(heatGrid.length / 7)}, 1fr)`,
                    gridTemplateRows: 'repeat(7, 11px)',
                    gridAutoFlow: 'column',
                  }}
                >
                  {heatGrid.map((cell, i) => (
                    <div
                      key={i}
                      className={cn('w-[11px] h-[11px] rounded-[1px]', getHeatColor(cell.count))}
                      title={`${cell.date}: ${cell.count > 0 ? '已打卡' : '未打卡'}`}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Legend */}
            <div className="flex items-center justify-end gap-2 mt-3">
              <span className="text-[0.55rem] text-muted-foreground/60 font-mono">Less</span>
              <div className="w-[11px] h-[11px] rounded-[1px] bg-secondary" />
              <div className="w-[11px] h-[11px] rounded-[1px] bg-primary/20" />
              <div className="w-[11px] h-[11px] rounded-[1px] bg-primary/50" />
              <span className="text-[0.55rem] text-muted-foreground/60 font-mono">More</span>
            </div>
          </CardContent>
        </Card>
      </section>
    </div>
  )
}

// Compute month label positions for the heatmap
function getMonthLabels(grid: { month: number }[]): { label: string; width: number }[] {
  const monthNames = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月']
  const labels: { label: string; width: number }[] = []
  let currentMonth = -1
  let count = 0

  for (let i = 0; i < grid.length; i++) {
    if (grid[i].month !== currentMonth) {
      if (currentMonth >= 0 && count > 0) {
        labels[labels.length - 1].width = count * 12
      }
      labels.push({ label: monthNames[grid[i].month], width: 0 })
      currentMonth = grid[i].month
      count = 0
    }
    count++
  }
  if (labels.length > 0) {
    labels[labels.length - 1].width = count * 12
  }

  return labels
}
