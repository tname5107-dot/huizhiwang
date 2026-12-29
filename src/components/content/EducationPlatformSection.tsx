import { useState, useMemo } from 'react'
import { ExternalLink, GraduationCap, BookOpen, Library, Microscope, Wrench } from 'lucide-react'
import { ScrollReveal, StaggerList, StaggerItem } from '@/animations'
import { EDUCATION_PLATFORMS, CATEGORIES, type CategoryValue } from '@/data/educationPlatforms'

const CATEGORY_ICONS: Record<string, React.ReactNode> = {
  'online-course': <GraduationCap className="w-4 h-4" />,
  textbook: <BookOpen className="w-4 h-4" />,
  library: <Library className="w-4 h-4" />,
  academic: <Microscope className="w-4 h-4" />,
  tools: <Wrench className="w-4 h-4" />,
}

function PlatformLogo({ name, logo }: { name: string; logo?: string }) {
  const [imgError, setImgError] = useState(false)
  const char = name.charAt(0)

  if (logo && !imgError) {
    return (
      <div className="w-14 h-14 rounded-xl flex items-center justify-center shrink-0 bg-white border border-border/30 shadow-[0_1px_3px_rgba(0,0,0,0.04)] overflow-hidden">
        <img
          src={logo}
          alt={name}
          className="w-10 h-10 object-contain"
          onError={() => setImgError(true)}
        />
      </div>
    )
  }

  return (
    <div className="w-14 h-14 rounded-xl flex items-center justify-center shrink-0 bg-gradient-to-br from-primary/8 to-primary/3 border border-primary/10">
      <span className="text-base font-heading font-semibold text-primary/80">{char}</span>
    </div>
  )
}

export function EducationPlatformSection() {
  const [activeCategory, setActiveCategory] = useState<CategoryValue>('all')

  const filteredPlatforms = useMemo(() => {
    if (activeCategory === 'all') return EDUCATION_PLATFORMS
    return EDUCATION_PLATFORMS.filter((p) => p.category === activeCategory)
  }, [activeCategory])

  return (
    <section>
      {/* Section header */}
      <div className="flex flex-col items-center gap-3 mb-10">
        <div className="flex items-center gap-3">
          <span className="tech-tag">导</span>
          <span className="block w-[2px] h-6 bg-gradient-to-b from-primary/40 to-transparent rounded-full" />
          <div>
            <h2 className="text-2xl font-semibold font-heading">优质教育资源导航</h2>
            <p className="text-sm text-muted-foreground mt-1">精选国内外优质教育平台，助力学习成长</p>
          </div>
        </div>
      </div>

      {/* Category filter tabs */}
      <ScrollReveal>
        <div className="flex flex-wrap items-center justify-center gap-2 mb-8">
          {CATEGORIES.map((cat) => {
            const isActive = activeCategory === cat.value
            return (
              <button
                key={cat.value}
                onClick={() => setActiveCategory(cat.value)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-sm font-medium transition-all duration-300 ${
                  isActive
                    ? 'bg-primary text-primary-foreground shadow-[0_2px_8px_var(--shadow-primary)]'
                    : 'tech-btn-outline text-muted-foreground hover:text-foreground'
                }`}
              >
                {cat.value !== 'all' && CATEGORY_ICONS[cat.value]}
                {cat.label}
              </button>
            )
          })}
        </div>
      </ScrollReveal>

      {/* Platform cards grid */}
      {filteredPlatforms.length === 0 ? (
        <p className="text-center text-muted-foreground py-16 text-sm">暂无该分类下的平台</p>
      ) : (
        <StaggerList
          key={activeCategory}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"
          staggerDelay={0.04}
        >
          {filteredPlatforms.map((platform) => (
            <StaggerItem key={platform.id}>
              <a
                href={platform.url}
                target="_blank"
                rel="noopener noreferrer"
                className="tech-card flex flex-col gap-3 p-4 h-full group/link no-underline text-inherit"
              >
                {/* Top: logo + name + badges */}
                <div className="flex items-start gap-3">
                  <PlatformLogo name={platform.name} logo={platform.logo} />
                  <div className="flex-1 min-w-0">
                    <h3 className="font-heading font-semibold text-sm leading-snug text-foreground group-hover/link:text-primary transition-colors duration-300">
                      {platform.name}
                    </h3>
                    <div className="flex items-center gap-1.5 mt-1">
                      {platform.isOfficial && (
                        <span className="text-[10px] px-1.5 py-px rounded bg-primary/10 text-primary/80 font-medium">
                          官方
                        </span>
                      )}
                      {platform.isFree && (
                        <span className="text-[10px] px-1.5 py-px rounded bg-emerald-500/10 text-emerald-600 font-medium">
                          免费
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Description */}
                <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2 flex-1">
                  {platform.description}
                </p>

                {/* Visit button */}
                <span className="inline-flex items-center justify-center gap-1.5 w-full py-2 rounded-lg border border-border/40 text-xs text-muted-foreground group-hover/link:text-primary group-hover/link:border-primary/30 group-hover/link:bg-primary/[0.02] transition-all duration-300">
                  <ExternalLink className="w-3 h-3" />
                  访问官网
                </span>
              </a>
            </StaggerItem>
          ))}
        </StaggerList>
      )}
    </section>
  )
}
