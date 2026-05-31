import { Card, CardContent } from '@/components/ui/card'
import { MessageCircle, Mail } from 'lucide-react'

const contacts = [
  { icon: <MessageCircle className="w-4 h-4" />, label: '微信', value: 'LiNaKRbCsFrmeila' },
  { icon: <MessageCircle className="w-4 h-4" />, label: 'QQ', value: '2403638215' },
  { icon: <Mail className="w-4 h-4" />, label: '邮箱', value: '19314416483@163.com' },
]

export function ContactSection() {
  return (
    <section className="mt-16 mb-8">
      <Card className="border-0 shadow-sm bg-gradient-to-b from-secondary/20 via-transparent to-transparent">
        <CardContent className="p-6 md:p-10 text-center">
          <h2 className="text-2xl font-semibold font-[family-name:var(--font-heading)] mb-2">
            📬 联系我们
          </h2>
          <p className="text-sm text-muted-foreground mb-6">
            如有问题或建议，欢迎通过以下方式联系我们
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-8">
            {contacts.map((c) => (
              <div key={c.label} className="flex items-center gap-2 text-sm">
                <span className="text-muted-foreground shrink-0">{c.icon}</span>
                <span className="text-muted-foreground">{c.label}：</span>
                <span className="font-medium text-foreground">{c.value}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </section>
  )
}
