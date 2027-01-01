import { afterEach, describe, expect, it } from 'vitest'
import { LongMemoryNativeProvider } from '../context/layered/longmemory-provider'

describe('LongMemoryNativeProvider', () => {
  let provider: LongMemoryNativeProvider | null = null

  afterEach(async () => {
    await provider?.close()
    provider = null
  })

  it('lazily creates an in-memory LongMemory and ingests then recalls a fact', async () => {
    provider = new LongMemoryNativeProvider()

    await provider.ingest({ user_id: 'alice', text: 'I prefer TypeScript' })
    const result = await provider.recall({ text: 'What language?', mode: 'strict' })

    expect(result).toBeDefined()
    expect(JSON.stringify(result)).toContain('TypeScript')
  })

  it('closes before first use without loading the dependency', async () => {
    provider = new LongMemoryNativeProvider()

    await expect(provider.close()).resolves.toBeUndefined()
    await expect(provider.close()).resolves.toBeUndefined()
  })
})
