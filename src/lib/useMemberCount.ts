import { useEffect, useState } from 'react'
import { supabase } from './supabase'

export function useMemberCount() {
  const [count, setCount] = useState<number | null>(null)

  useEffect(() => {
    supabase.rpc('member_count').then(({ data }) => {
      if (typeof data === 'number') setCount(data)
    })
  }, [])

  return count
}
