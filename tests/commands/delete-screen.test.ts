import { beforeEach, describe, expect, it, vi } from 'vitest'
import DeleteScreenCommand from '../../src/commands/delete-screen.js'

describe('DeleteScreenCommand', () => {
  let mockSession: any
  let command: DeleteScreenCommand

  beforeEach(() => {
    mockSession = {
      executeCommand: vi.fn().mockResolvedValue(undefined),
      log: vi.fn(),
    }
  })

  describe('validate', () => {
    it('should accept valid', () => {
      command = new DeleteScreenCommand({ screenIndex: 0 }, mockSession)
      expect(() => command.validate()).not.toThrow()

      command = new DeleteScreenCommand({ screenIndex: 255 }, mockSession)
      expect(() => command.validate()).not.toThrow()
    })

    it('should reject invalid', () => {
      command = new DeleteScreenCommand({ screenIndex: -1 }, mockSession)
      expect(() => command.validate()).toThrow('Index must be 0-255')

      command = new DeleteScreenCommand({ screenIndex: 256 }, mockSession)
      expect(() => command.validate()).toThrow('Index must be 0-255')
    })
  })

  describe('execute', () => {
    it('should execute command', async () => {
      command = new DeleteScreenCommand({ screenIndex: 2 }, mockSession)
      await command.execute()

      expect(mockSession.executeCommand).toHaveBeenCalledWith(expect.any(Buffer), 'Delete Screen 2')
    })
  })
})
