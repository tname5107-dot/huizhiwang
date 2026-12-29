import { Card, CardContent } from '@/components/ui/card'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Shield, FileText, BookOpen, Gift, CreditCard, Scale, AlertTriangle } from 'lucide-react'

interface Category {
  id: string
  icon: React.ReactNode
  title: string
  summary: string
  examples: { label: string; desc: string }[]
  note?: string
}

const categories: Category[] = [
  {
    id: 'original',
    icon: <Shield className="w-5 h-5" />,
    title: '一、你自己原创的内容',
    summary: '只要是你自己写的、画的、录的，你拥有完全的著作权，想怎么分享都行。',
    examples: [
      { label: '学习笔记', desc: '你自己整理的数学公式总结、历史时间轴、英语语法归纳' },
      { label: '原创试题', desc: '你自己出的练习题、模拟卷' },
      { label: '原创文章', desc: '你的学习心得、备考经验、教育观察' },
      { label: '原创课件', desc: '你自己做的 PPT、讲义' },
      { label: '原创视频/音频', desc: '你自己录制的知识讲解、朗读' },
    ],
    note: '唯一要注意的：如果你的笔记里大量抄录了某本教材的原文，那就不是纯原创了。用自己的话写。',
  },
  {
    id: 'government',
    icon: <FileText className="w-5 h-5" />,
    title: '二、政府公开发布的文件',
    summary: '根据《著作权法》第五条，法律、法规，国家机关的决议、决定、命令和其他具有立法、行政、司法性质的文件，不适用著作权保护。',
    examples: [
      { label: '教育部文件', desc: '课程标准、考试大纲、招生政策' },
      { label: '教育局通知', desc: '各地教育局发布的入学政策、放假安排' },
      { label: '考试院公告', desc: '高考改革方案、志愿填报规则' },
      { label: '法律法规', desc: '教育法、未成年人保护法等' },
    ],
    note: '这些文件你随便传，不涉及任何版权问题。',
  },
  {
    id: 'public-domain',
    icon: <BookOpen className="w-5 h-5" />,
    title: '三、已进入公共领域的作品',
    summary: '根据中国《著作权法》，著作权保护期是作者终生及其死亡后 50 年。超过这个期限，作品进入公共领域，任何人都可以自由使用。',
    examples: [
      { label: '作者去世超过 50 年', desc: '鲁迅（1936 年去世）、老舍（1966 年去世）、朱自清（1948 年去世）的所有作品' },
      { label: '1949 年以前出版的古籍', desc: '《论语》《史记》《资治通鉴》等古人著作' },
      { label: '外国作品作者去世超 50 年', desc: '托尔斯泰（1910 年去世）、马克·吐温（1910 年去世）' },
    ],
    note: '这些作品你可以直接上传，完全合法。很多经典文学、历史、哲学书籍都属于这一类。',
  },
  {
    id: 'free-license',
    icon: <Gift className="w-5 h-5" />,
    title: '四、作者明确免费授权的内容',
    summary: '有些当代内容，作者或出版方主动选择了"免费分享"。',
    examples: [
      { label: '开放获取论文', desc: '论文页面标注"Open Access"或 CC 协议（Creative Commons）' },
      { label: '作者公开分享的资料', desc: '作者自己在网上声明"可自由转载"' },
      { label: '试用版/样章', desc: '出版社主动放出的试读章节' },
    ],
    note: '传之前看一眼有没有授权声明。有 CC 协议的，按协议要求署名即可。',
  },
  {
    id: 'purchased',
    icon: <CreditCard className="w-5 h-5" />,
    title: '五、你自己购买的、有合法授权的内容',
    summary: '如果你购买了正版资源，且该资源的购买协议明确允许你在特定范围内分享（比如某些教育机构购买的"可校内共享"资源），那在这个范围内使用也没问题。',
    examples: [],
    note: '但要仔细看购买协议。大部分个人购买的电子书，协议是"仅供个人阅读"，不允许公开传播。',
  },
]

export function CopyrightSection() {
  return (
    <section id="copyright" className="mt-16 mb-8 scroll-mt-24">
      <Card className="border-0 shadow-sm bg-gradient-to-b from-secondary/20 via-transparent to-transparent">
        <CardContent className="p-6 md:p-10">
          <div className="text-center mb-8">
            <h2 className="text-2xl font-semibold font-heading mb-2 flex items-center justify-center gap-2">
              <Scale className="w-6 h-6 text-primary" />
              内容版权声明
            </h2>
            <p className="text-sm text-muted-foreground max-w-xl mx-auto leading-relaxed">
              在汇知网分享知识前，请确认你的内容属于以下任一类别，均可自由分享。
            </p>
          </div>

          <Accordion className="w-full space-y-3">
            {categories.map((cat) => (
              <AccordionItem
                key={cat.id}
                value={cat.id}
                className="border rounded-lg px-4 bg-background/60 data-[state=open]:bg-background data-[state=open]:shadow-sm transition-all"
              >
                <AccordionTrigger className="hover:no-underline py-4">
                  <div className="flex items-center gap-3 text-left">
                    <span className="text-primary shrink-0">{cat.icon}</span>
                    <div>
                      <span className="text-sm md:text-base font-medium">{cat.title}</span>
                      <p className="text-xs text-muted-foreground font-normal mt-0.5 hidden sm:block">
                        {cat.summary}
                      </p>
                    </div>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="pb-4 pt-0">
                  <p className="text-sm text-muted-foreground mb-3 sm:hidden">{cat.summary}</p>
                  {cat.examples.length > 0 && (
                    <div className="overflow-x-auto mb-3">
                      <table className="w-full text-sm border-collapse">
                        <thead>
                          <tr className="border-b bg-secondary/30">
                            <th className="text-left py-2 px-3 text-xs font-medium text-muted-foreground w-24">类型</th>
                            <th className="text-left py-2 px-3 text-xs font-medium text-muted-foreground">举例</th>
                          </tr>
                        </thead>
                        <tbody>
                          {cat.examples.map((ex) => (
                            <tr key={ex.label} className="border-b last:border-0">
                              <td className="py-2 px-3 font-medium text-xs">{ex.label}</td>
                              <td className="py-2 px-3 text-xs text-muted-foreground">{ex.desc}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  {cat.note && (
                    <div className="flex items-start gap-2 p-3 rounded-lg bg-[#F59E0B]/10 border border-[#F59E0B]/25 text-sm">
                      <AlertTriangle className="w-4 h-4 shrink-0 text-[#F59E0B]" />
                      <p className="text-[#B45309] text-xs md:text-sm">{cat.note}</p>
                    </div>
                  )}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </CardContent>
      </Card>
    </section>
  )
}
