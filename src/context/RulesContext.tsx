import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { clearSolverCache } from '@/lib/yatzy/solver'
import {
  DEFAULT_RULES,
  loadRulesFromStorage,
  rulesEqual,
  saveRulesToStorage,
  type YatzyRules,
} from '@/lib/yatzy/rules'

interface RulesContextValue {
  rules: YatzyRules
  setRules: (rules: YatzyRules) => void
}

const RulesContext = createContext<RulesContextValue | null>(null)

export function RulesProvider({ children }: { children: ReactNode }) {
  const [rules, setRulesState] = useState<YatzyRules>(() => loadRulesFromStorage())

  const setRules = useCallback((next: YatzyRules) => {
    setRulesState((prev) => {
      if (rulesEqual(prev, next)) return prev
      saveRulesToStorage(next)
      clearSolverCache()
      return next
    })
  }, [])

  const value = useMemo(() => ({ rules, setRules }), [rules, setRules])

  return (
    <RulesContext.Provider value={value}>{children}</RulesContext.Provider>
  )
}

export function useRules(): RulesContextValue {
  const ctx = useContext(RulesContext)
  if (!ctx) {
    return { rules: DEFAULT_RULES, setRules: () => {} }
  }
  return ctx
}
