import { beforeEach, describe, expect, it, vi } from 'vitest'
import FunModeCommand from '../../src/commands/fun-mode.js'

describe('FunModeCommand', () => {
  let mockSession: any
  let command: FunModeCommand

  beforeEach(() => {
    mockSession = {
      executeCommand: vi.fn().mockResolvedValue(undefined),
      log: vi.fn(),
    }
  })

  describe('execute', () => {
    it('should execute command when enabled', async () => {
      command = new FunModeCommand({ enabled: true }, mockSession)
      await command.execute()

      expect(mockSession.executeCommand).toHaveBeenCalledWith(expect.any(Buffer), 'Fun Mode ON')
    })

    it('should execute command when disabled', async () => {
      command = new FunModeCommand({ enabled: false }, mockSession)
      await command.execute()

      expect(mockSession.executeCommand).toHaveBeenCalled()
    })
  })
})
