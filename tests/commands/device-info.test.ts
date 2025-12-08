import { beforeEach, describe, expect, it, vi } from 'vitest'
import DeviceInfoCommand from '../../src/commands/device-info.js'

vi.mock('../../src/device-session.js')

describe('DeviceInfoCommand', () => {
  let mockSession: any
  let command: DeviceInfoCommand

  beforeEach(() => {
    vi.clearAllMocks()
    mockSession = {
      executeCommand: vi.fn().mockResolvedValue(undefined),
      log: vi.fn(),
      setAckResolver: vi.fn(),
    }
  })

  describe('execute', () => {
    it('should execute command', async () => {
      let ackResolverCallback: ((data: Buffer) => void) | null = null

      mockSession.setAckResolver.mockImplementation((cb: any) => {
        ackResolverCallback = cb
      })

      command = new DeviceInfoCommand(mockSession)
      const executePromise = command.execute()

      // Wait for async setup
      await new Promise(resolve => setTimeout(resolve, 10))

      // Verify executeCommand was called with correct parameters
      expect(mockSession.executeCommand).toHaveBeenCalledWith(
        expect.any(Buffer),
        'Get Device Info',
        expect.objectContaining({
          timeoutMs: 2000,
          waitForAck: false,
          withoutResponse: false,
        })
      )

      // Simulate device response with type byte 128 (64x64)
      const responseBuffer = Buffer.from([0, 0, 0, 0, 128, 0, 0, 0])
      ackResolverCallback!(responseBuffer)

      const result = await executePromise

      // Verify correct device info was returned
      expect(result).toEqual({
        height: 64,
        type: 0,
        width: 64,
      })

      // Verify ack resolver was cleared
      expect(mockSession.setAckResolver).toHaveBeenCalledWith(null)

      // Verify buffer contains time info
      const sentBuffer = mockSession.executeCommand.mock.calls[0][0]
      expect(sentBuffer[0]).toBe(8) // Length
      expect(sentBuffer[2]).toBe(1) // Command
      expect(sentBuffer[3]).toBe(0x80) // Type
    })
  })
})
