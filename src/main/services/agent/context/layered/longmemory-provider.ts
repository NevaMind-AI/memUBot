/**
 * Optional LongMemory memory provider.
 *
 * LongMemory is an optional dependency (`longmemory@^2.1.6`, Node.js >= 20).
 * Install it with `npm install longmemory` and opt in by constructing this
 * provider explicitly. The package is imported lazily on first use, so the
 * default in-process memory path is unchanged when it is not installed.
 */

export interface LongMemoryProviderOptions {
  store?: 'sqlite'
  db_path?: string
  tenant_id?: string
  user_id?: string
}

export interface LongMemoryIngestInput {
  user_id: string
  text: string
}

export interface LongMemoryRecallInput {
  text: string
  mode?: 'strict'
}

export interface LongMemoryProvider {
  ingest(input: LongMemoryIngestInput): Promise<void>
  recall(input: LongMemoryRecallInput): Promise<unknown>
  close(): Promise<void>
}

interface LongMemoryRuntime {
  ingest(input: { user_id: string; text: string }): Promise<unknown>
  recall(input: { text: string; mode: 'strict' }): Promise<unknown>
  close(): Promise<unknown>
}

interface LongMemoryModule {
  createMemory?: (options?: Record<string, unknown>) => Promise<LongMemoryRuntime>
  create_memory?: (options?: Record<string, unknown>) => Promise<LongMemoryRuntime>
}

function toNativeOptions(options: LongMemoryProviderOptions): Record<string, unknown> {
  const native: Record<string, unknown> = {}
  if (options.store !== undefined) native.store = options.store
  if (options.db_path !== undefined) native.db_path = options.db_path
  if (options.tenant_id !== undefined) native.tenant_id = options.tenant_id
  if (options.user_id !== undefined) native.user_id = options.user_id
  return native
}

export class LongMemoryNativeProvider implements LongMemoryProvider {
  private runtime: LongMemoryRuntime | null = null
  private runtimePromise: Promise<LongMemoryRuntime> | null = null

  constructor(private readonly options: LongMemoryProviderOptions = {}) {}

  private async createRuntime(): Promise<LongMemoryRuntime> {
    const module = (await import('longmemory')) as unknown as LongMemoryModule
    const createMemory = module.createMemory ?? module.create_memory
    if (typeof createMemory !== 'function') {
      throw new Error('longmemory is installed but does not export createMemory')
    }

    const nativeOptions = toNativeOptions(this.options)
    if (Object.keys(nativeOptions).length === 0) {
      return createMemory()
    }
    return createMemory(nativeOptions)
  }

  private async getRuntime(): Promise<LongMemoryRuntime> {
    if (this.runtime) return this.runtime

    if (!this.runtimePromise) {
      this.runtimePromise = this.createRuntime()
        .then((runtime) => {
          this.runtime = runtime
          return runtime
        })
        .catch((error) => {
          this.runtimePromise = null
          throw error
        })
    }

    return this.runtimePromise
  }

  async ingest(input: LongMemoryIngestInput): Promise<void> {
    const runtime = await this.getRuntime()
    await runtime.ingest({ user_id: input.user_id, text: input.text })
  }

  async recall(input: LongMemoryRecallInput): Promise<unknown> {
    const runtime = await this.getRuntime()
    return runtime.recall({ text: input.text, mode: input.mode ?? 'strict' })
  }

  async close(): Promise<void> {
    const runtime = this.runtime ?? (this.runtimePromise ? await this.runtimePromise : null)
    this.runtime = null
    this.runtimePromise = null
    if (runtime) {
      await runtime.close()
    }
  }
}
