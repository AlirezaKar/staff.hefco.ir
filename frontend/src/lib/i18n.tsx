import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { dict } from '../languages/catalogs'

export type Lang = 'en' | 'fa' | 'fr' | 'ar' | 'zh' | 'de' | 'ja'
export type DictKey = keyof (typeof dict)['en']

interface I18nCtx {
  lang: Lang
  dir: 'ltr' | 'rtl'
  setLang: (l: Lang) => void
  t: (k: DictKey) => string
}

const Ctx = createContext<I18nCtx | null>(null)

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    const saved = localStorage.getItem('lang')
    return saved && ['en', 'fa', 'fr', 'ar', 'zh', 'de', 'ja'].includes(saved) ? saved as Lang : 'en'
  })
  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'fa' || lang === 'ar' ? 'rtl' : 'ltr'
    localStorage.setItem('lang', lang)
  }, [lang])
  const t = useCallback((k: DictKey) => (dict[lang] as Partial<Record<DictKey, string>>)[k] ?? dict.en[k] ?? k, [lang])
  const value = useMemo<I18nCtx>(
    () => ({ lang, dir: lang === 'fa' || lang === 'ar' ? 'rtl' : 'ltr', setLang: setLangState, t }),
    [lang, t],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useI18n() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider')
  return ctx
}
