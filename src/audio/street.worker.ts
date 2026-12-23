import { bake, plan } from './street.ts'

// Loops are handed over one by one, the closest ones first.
const post = postMessage as unknown as (message: unknown, transfer: Transferable[]) => void
for (let i = 0; i < plan.length; i++) {
  const [l, r] = bake(i)
  post({ i, l, r }, [l.buffer, r.buffer])
}
close()
