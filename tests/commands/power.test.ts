import { beforeEach, describe, expect, it, vi } from 'vitest'
import PowerCommand from '../../src/commands/power.js'

vi.mock('../../src/utils.js', () => ({
  delay: vi.fn().mockResolvedValue(undefined),
  log: vi.fn(),
}))

describe('PowerCommand', () => {
  let mockSession: any
  let command: PowerCommand

  beforeEach(() => {
    mockSession = {
      clear: vi.fn().mockResolvedValue(undefined),
      executeCommand: vi.fn().mockResolvedValue(undefined),
      log: vi.fn(),
    }
  })

  describe('execute', () => {
    it('should execute power on command', async () => {
      command = new PowerCommand({ on: true }, mockSession)
      await command.execute()

      expect(mockSession.executeCommand).toHaveBeenCalledWith(
        expect.any(Buffer),
        'Power ON',
        expect.objectContaining({
          timeoutMs: 5000,
          waitForAck: true,
        })
      )
    })

    it('should execute power off command', async () => {
      command = new PowerCommand({ on: false }, mockSession)
      await command.execute()

      expect(mockSession.executeCommand).toHaveBeenCalledWith(
        expect.any(Buffer),
        'Power OFF',
        expect.objectContaining({
          timeoutMs: 5000,
          waitForAck: true,
        })
      )
    })

    it('should clear display before powering off', async () => {
      command = new PowerCommand({ on: false }, mockSession)
      await command.execute()

      expect(mockSession.clear).toHaveBeenCalled()
    })

    it('should not clear display when powering on', async () => {
      command = new PowerCommand({ on: true }, mockSession)
      await command.execute()

      expect(mockSession.clear).not.toHaveBeenCalled()
    })

    it('should create buffer with correct power state', async () => {
      command = new PowerCommand({ on: true }, mockSession)
      await command.execute()

      const buffer = mockSession.executeCommand.mock.calls[0][0]
      expect(buffer[4]).toBe(1)
    })

    it('should handle clear error when powering off', async () => {
      mockSession.clear.mockRejectedValue(new Error('Clear failed'))
      command = new PowerCommand({ on: false }, mockSession)

      await command.execute()

      expect(mockSession.executeCommand).toHaveBeenCalled()
    })
  })
})
