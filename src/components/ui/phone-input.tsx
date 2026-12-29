import { useState, useRef, useEffect } from 'react'
import { Input } from '@/components/ui/input'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface CountryCodeOption {
  code: string
  label: string
  flag: string
}

export const COUNTRY_CODES: CountryCodeOption[] = [
  { code: '+86', label: '中国', flag: '🇨🇳' },
  { code: '+852', label: '香港', flag: '🇭🇰' },
  { code: '+886', label: '台湾', flag: '🇹🇼' },
  { code: '+1', label: '美国', flag: '🇺🇸' },
  { code: '+81', label: '日本', flag: '🇯🇵' },
  { code: '+82', label: '韩国', flag: '🇰🇷' },
  { code: '+65', label: '新加坡', flag: '🇸🇬' },
]

function CountryCodeSelect({
  value,
  onChange,
}: {
  value: string
  onChange: (code: string) => void
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  const selected = COUNTRY_CODES.find(c => c.code === value) || COUNTRY_CODES[0]

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1 h-full px-2.5 text-sm bg-secondary/20 border-0 rounded-l-lg hover:bg-secondary/40 transition-colors cursor-pointer whitespace-nowrap"
      >
        <span>{selected.flag}</span>
        <span className="text-muted-foreground">{selected.code}</span>
        <ChevronDown className={cn('w-3 h-3 text-muted-foreground transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="absolute top-full left-0 mt-1 w-48 bg-card border border-border rounded-lg shadow-lg z-50 max-h-60 overflow-auto">
          {COUNTRY_CODES.map(c => (
            <button
              key={c.code}
              type="button"
              className={cn(
                'flex items-center gap-2 w-full px-3 py-2 text-sm hover:bg-secondary/50 transition-colors cursor-pointer',
                c.code === value && 'bg-primary/10 text-primary font-medium'
              )}
              onClick={() => { onChange(c.code); setOpen(false) }}
            >
              <span>{c.flag}</span>
              <span>{c.code}</span>
              <span className="text-muted-foreground">{c.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

interface PhoneInputProps {
  countryCode: string
  onCountryCodeChange: (code: string) => void
  phone: string
  onPhoneChange: (phone: string) => void
  placeholder?: string
  disabled?: boolean
  className?: string
}

export function PhoneInput({
  countryCode,
  onCountryCodeChange,
  phone,
  onPhoneChange,
  placeholder = '手机号',
  disabled = false,
  className,
}: PhoneInputProps) {
  return (
    <div className={cn('flex rounded-lg border border-border overflow-hidden focus-within:ring-1 focus-within:ring-ring', className)}>
      <CountryCodeSelect value={countryCode} onChange={onCountryCodeChange} />
      <Input
        type="tel"
        value={phone}
        onChange={e => {
          const v = e.target.value.replace(/\D/g, '')
          onPhoneChange(v)
        }}
        placeholder={placeholder}
        disabled={disabled}
        className="border-0 rounded-none bg-transparent flex-1 focus-visible:ring-0"
        maxLength={15}
      />
    </div>
  )
}
