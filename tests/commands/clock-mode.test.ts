import { beforeEach, describe, expect, it, vi } from 'vitest'
import ClockModeCommand, { ClockModeCommandOptions } from '../../src/commands/clock-mode.js'

describe('ClockModeCommand', () => {
  let mockSession: any
  let command: ClockModeCommand

  beforeEach(() => {
    mockSession = {
      executeCommand: vi.fn().mockResolvedValue(undefined),
      log: vi.fn(),
    }
  })

  describe('execute', () => {
    it('should execute command', async () => {
      const options = {
        date: '2024-06-15',
        style: 1,
      } as ClockModeCommandOptions
      command = new ClockModeCommand(options, mockSession)
      await command.execute()

      expect(mockSession.executeCommand).toHaveBeenCalledWith(
        expect.any(Buffer),
        'Set Clock Mode (Style 1)'
      )
    })
  })
})
