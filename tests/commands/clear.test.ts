import { beforeEach, describe, expect, it, vi } from 'vitest'
import ClearCommand from '../../src/commands/clear.js'

describe('ClearCommand', () => {
  let mockSession: any
  let command: ClearCommand

  beforeEach(() => {
    mockSession = {
      executeCommand: vi.fn().mockResolvedValue(undefined),
      log: vi.fn(),
    }
  })

  describe('execute', () => {
    it('should execute command', async () => {
      command = new ClearCommand(mockSession)
      await command.execute()

      expect(mockSession.executeCommand).toHaveBeenCalledWith(
        expect.any(Buffer),
        'Clear EEPROM',
        expect.objectContaining({
          timeoutMs: 5000,
          waitForAck: true,
          withoutResponse: false,
        })
      )
    })
  })
})
