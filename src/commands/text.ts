import { createCanvas } from 'canvas'
import DeviceSession from '../device-session.js'
import BaseCommand from './base.js'
import DeviceInfoCommand from './device-info.js'

type ChunkItem = { imageData: Uint8ClampedArray; width: number; height: number }

export type TextCommandOptions = {
  text: string
  animation?: number
  speed?: number
  color?: string
  bgColor?: string | null
  rainbowMode?: number
  saveSlot?: number
  fontFamily?: string
  fontSize?: number | null
  varWidth?: boolean
  chunkWidth?: number
  rtl?: boolean
}

const CHUNK_SIZE = 244
const DEFAULT_CHAR_HEIGHT = 16

export default class TextCommand extends BaseCommand {
  private _options: TextCommandOptions

  constructor(options: TextCommandOptions, deviceSession: DeviceSession) {
    super(deviceSession)
    this._options = options
  }

  name = 'Text Display'

  async execute(): Promise<void> {
    const {
      animation = 1,
      bgColor = null,
      chunkWidth = 16,
      color = 'ffffff',
      fontFamily = 'Arial',
      fontSize = null,
      rainbowMode = 0,
      rtl = false,
      saveSlot = 0,
      speed = 80,
      text,
      varWidth = false,
    } = this._options

    const deviceInfoCommand = new DeviceInfoCommand(this.session)
    const deviceInfo = await deviceInfoCommand.execute()

    // Auto-detect charHeight
    let effectiveCharHeight: number
    if (deviceInfo) {
      effectiveCharHeight = deviceInfo.height
    } else {
      effectiveCharHeight = DEFAULT_CHAR_HEIGHT
    }

    if (effectiveCharHeight <= 1 || effectiveCharHeight > 128) {
      throw new Error('Character height must be between 1 and 128 pixels')
    }

    const colorBytes = Buffer.from(color, 'hex')

    // Build properties section (13 bytes)
    const properties = Buffer.alloc(13)
    properties.writeUInt8(0x00, 0) // Reserved
    properties.writeUInt8(0x01, 1) // Reserved
    properties.writeUInt8(0x01, 2) // Reserved
    properties.writeUInt8(animation & 0xff, 3)
    properties.writeUInt8(speed & 0xff, 4)
    properties.writeUInt8(rainbowMode & 0xff, 5)
    colorBytes.copy(properties, 6) // R, G, B

    // Background color (4 bytes)
    if (bgColor) {
      properties.writeUInt8(0x01, 9)
      const bgColorBytes = Buffer.from(bgColor, 'hex')
      bgColorBytes.copy(properties, 10)
    } else {
      properties.writeUInt8(0x00, 9)
      properties.writeUInt8(0x00, 10)
      properties.writeUInt8(0x00, 11)
      properties.writeUInt8(0x00, 12)
    }

    // Encode characters
    let charactersBytes: Buffer
    let numChars: number

    if (varWidth) {
      const { height, imageData, width } = this._renderTextAsImage(
        text,
        effectiveCharHeight,
        fontFamily,
        fontSize
      )
      let chunks = this._splitImageIntoChunks(imageData, width, height, chunkWidth)

      // Reverse chunks for RTL if requested
      if (rtl) {
        chunks = chunks.reverse()
      }

      charactersBytes = this._encodeTextChunked(chunks, effectiveCharHeight, color)
      numChars = chunks.length
    } else {
      // Original character-by-character encoding
      charactersBytes = this._encodeText(text, effectiveCharHeight, color, fontFamily, fontSize)
      numChars = text.length
    }

    // Build data payload: [num_chars] + properties + characters
    const dataPayload = Buffer.concat([Buffer.from([numChars]), properties, charactersBytes])

    // Calculate CRC32
    const crc32 = this._crc32LE(dataPayload)
    const payloadSize = dataPayload.length

    // Split into windows (Reduced to 2KB to be safe)
    const windowSize = 2 * 1024
    let pos = 0
    let windowIndex = 0

    while (pos < payloadSize) {
      const windowEnd = Math.min(pos + windowSize, payloadSize)
      const chunkPayload = dataPayload.slice(pos, windowEnd)

      // Build frame header (13 bytes)
      const option = windowIndex === 0 ? 0x00 : 0x02
      const frameHeader = Buffer.alloc(13)

      frameHeader.writeUInt8(0x00, 0) // Reserved
      frameHeader.writeUInt8(0x01, 1) // Command
      frameHeader.writeUInt8(option, 2) // Option
      frameHeader.writeUInt32LE(payloadSize, 3) // Payload size
      frameHeader.writeUInt32LE(crc32, 7) // CRC32
      frameHeader.writeUInt8(0x00, 11) // Reserved
      frameHeader.writeUInt8(saveSlot & 0xff, 12) // Save slot

      // Combine header + payload
      const frameContent = Buffer.concat([frameHeader, chunkPayload])

      // Add length prefix (2 bytes little endian)
      const frameLen = frameContent.length + 2
      const prefix = Buffer.alloc(2)
      prefix.writeUInt16LE(frameLen, 0)

      const message = Buffer.concat([prefix, frameContent])

      // Chunk message into 244-byte packets (BLE MTU limitation)
      const packets: Buffer[] = []
      let chunkPos = 0

      while (chunkPos < message.length) {
        const chunkEnd = Math.min(chunkPos + CHUNK_SIZE, message.length)
        packets.push(message.slice(chunkPos, chunkEnd))
        chunkPos = chunkEnd
      }

      // Send window using DeviceSession's unified command writer
      await this.session.executeCommand(packets, `Text Window ${windowIndex + 1}`, {
        packetDelay: 20,
        waitForAck: true,
      })

      windowIndex++
      pos = windowEnd
    }
  }

  validate(): void {
    const {
      animation = 1,
      bgColor = null,
      color = 'ffffff',
      rainbowMode = 0,
      saveSlot = 0,
      speed = 80,
      text,
    } = this._options

    const checks: [number, number, number, string][] = [
      [rainbowMode, 0, 9, 'Rainbow mode'],
      [animation, 0, 7, 'Animation'],
      [saveSlot, 0, 255, 'Save slot'],
      [speed, 0, 100, 'Speed'],
      [text.length, 1, 500, 'Text length'],
    ]

    for (const [param, min, max, name] of checks) {
      if (param < min || param > max) {
        throw new Error(`${name} must be between ${min} and ${max} (got ${param})`)
      }
    }

    if (!/^[0-9a-fA-F]{6}$/.test(color)) {
      throw new Error('Color must be 6-character hex string')
    }

    if (bgColor && !/^[0-9a-fA-F]{6}$/.test(bgColor)) {
      throw new Error('Background color must be 6-character hex string')
    }
  }

  /**
   * Helper: Calculate CRC32 (little endian)
   */
  _crc32LE(buffer: Buffer): number {
    let crc = 0xffffffff

    for (let i = 0; i < buffer.length; i++) {
      crc ^= buffer[i]
      for (let j = 0; j < 8; j++) {
        crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1))
      }
    }

    return ~crc >>> 0
  }

  /**
   * Helper: Reverse bits in a 16-bit integer
   */
  _reverseBits16(n: number): number {
    n = ((n & 0xff00) >> 8) | ((n & 0x00ff) << 8)
    n = ((n & 0xf0f0) >> 4) | ((n & 0x0f0f) << 4)
    n = ((n & 0xcccc) >> 2) | ((n & 0x3333) << 2)
    n = ((n & 0xaaaa) >> 1) | ((n & 0x5555) << 1)
    return n
  }

  /**
   * Helper: Reverse bit order in each 16-bit chunk
   */
  _logicReverseBitsOrderBytes(data: Buffer | number[]): Buffer {
    if (data.length % 2 !== 0) {
      throw new Error('Data length must be multiple of 2 bytes for bit reversal')
    }
    const out: number[] = []
    for (let i = 0; i < data.length; i += 2) {
      const value = data[i] | (data[i + 1] << 8)
      const rev = this._reverseBits16(value)
      out.push((rev >> 8) & 0xff)
      out.push(rev & 0xff)
    }
    return Buffer.from(out)
  }

  /**
   * Helper: Convert rendered character image to bitmap bytes
   */
  _charImageToBytes(imageData: Uint8ClampedArray, charWidth: number, charHeight: number): Buffer {
    const dataBytes: number[] = []

    for (let y = 0; y < charHeight; y++) {
      let lineValue = 0
      let lineValue2 = 0

      for (let x = 0; x < charWidth; x++) {
        const idx = (y * charWidth + x) * 4
        const pixel = imageData[idx] // R channel (grayscale)

        if (pixel > 0) {
          if (x < 16) {
            lineValue |= 1 << (15 - x)
          } else {
            lineValue2 |= 1 << (31 - x)
          }
        }
      }

      // Merge for 32-bit value if needed
      lineValue = charWidth > 16 ? lineValue2 | (lineValue << 16) : lineValue

      // Build line bytes based on width
      let byteLen
      if (charWidth <= 8) {
        lineValue >>= 8
        byteLen = 1
      } else if (charWidth <= 16) {
        byteLen = 2
      } else if (charWidth <= 24) {
        lineValue >>= 8
        byteLen = 3
      } else {
        byteLen = 4
      }

      // Write as big-endian
      for (let i = byteLen - 1; i >= 0; i--) {
        dataBytes.push((lineValue >> (i * 8)) & 0xff)
      }
    }

    return Buffer.from(dataBytes)
  }

  /**
   * Helper: Render a character to bitmap using canvas
   */
  _renderCharacter(
    char: string,
    charHeight: number,
    fontFamily: string = 'Arial',
    fontSize: number | null = null
  ): { imageData: Uint8ClampedArray; charWidth: number } {
    fontSize = fontSize || charHeight

    // Create temporary canvas to measure text
    const tempCanvas = createCanvas(100, charHeight)
    const tempCtx = tempCanvas.getContext('2d')
    tempCtx.font = `${fontSize}px ${fontFamily}`
    const metrics = tempCtx.measureText(char)
    const charWidth = Math.ceil(metrics.width) + 2 // Add padding

    // Validate character width based on height
    const maxWidth = charHeight === 32 ? 32 : 16
    if (charWidth > maxWidth) {
      const recommendedSize = charHeight === 32 ? '20-28px' : '10-14px'
      throw new Error(
        `Character '${char}' is ${charWidth}px wide, which exceeds the maximum of ${maxWidth}px for ${charHeight}px height.\n` +
          `Current fontSize: ${fontSize}px\n` +
          `Recommended fontSize for ${charHeight}px height: ${recommendedSize}\n` +
          `Try: 1) Reduce fontSize, 2) Use a narrower font (e.g., 'Arial Narrow'), or 3) Remove wide characters like W, M`
      )
    }

    // Create actual canvas
    const canvas = createCanvas(charWidth, charHeight)
    const ctx = canvas.getContext('2d')

    // Fill black background
    ctx.fillStyle = 'black'
    ctx.fillRect(0, 0, charWidth, charHeight)

    // Draw white text
    ctx.fillStyle = 'white'
    ctx.font = `${fontSize}px ${fontFamily}`
    ctx.textBaseline = 'top'
    ctx.fillText(char, 1, 0)

    // Get image data
    const imageData = ctx.getImageData(0, 0, charWidth, charHeight)

    return { charWidth, imageData: imageData.data }
  }

  /**
   * Helper: Render full text as a single image
   */
  _renderTextAsImage(
    text: string,
    charHeight: number,
    fontFamily: string = 'Arial',
    fontSize: number | null = null
  ): ChunkItem {
    fontSize = fontSize || charHeight

    // Create temporary canvas to measure text
    const tempCanvas = createCanvas(1000, charHeight)
    const tempCtx = tempCanvas.getContext('2d')
    tempCtx.font = `${fontSize}px ${fontFamily}`
    const metrics = tempCtx.measureText(text)
    const textWidth = Math.ceil(metrics.width) + 4 // Add padding

    // Create actual canvas with measured width
    const canvas = createCanvas(textWidth, charHeight)
    const ctx = canvas.getContext('2d')

    // Fill black background
    ctx.fillStyle = 'black'
    ctx.fillRect(0, 0, textWidth, charHeight)

    // Draw white text
    ctx.fillStyle = 'white'
    ctx.font = `${fontSize}px ${fontFamily}`
    ctx.textBaseline = 'top'
    ctx.fillText(text, 2, 0)

    // Get image data
    const imageData = ctx.getImageData(0, 0, textWidth, charHeight)

    return { height: charHeight, imageData: imageData.data, width: textWidth }
  }

  /**
   * Helper: Split image into fixed-width chunks
   */
  _splitImageIntoChunks(
    imageData: Uint8ClampedArray,
    width: number,
    height: number,
    chunkWidth: number
  ): ChunkItem[] {
    const chunks: ChunkItem[] = []

    for (let x = 0; x < width; x += chunkWidth) {
      const actualWidth = Math.min(chunkWidth, width - x)
      const chunkData = new Uint8ClampedArray(chunkWidth * height * 4)

      // Fill with black (transparent)
      for (let i = 0; i < chunkData.length; i += 4) {
        chunkData[i] = 0 // R
        chunkData[i + 1] = 0 // G
        chunkData[i + 2] = 0 // B
        chunkData[i + 3] = 255 // A
      }

      // Copy the actual chunk data
      for (let cy = 0; cy < height; cy++) {
        for (let cx = 0; cx < actualWidth; cx++) {
          const srcIdx = (cy * width + (x + cx)) * 4
          const dstIdx = (cy * chunkWidth + cx) * 4
          chunkData[dstIdx] = imageData[srcIdx]
          chunkData[dstIdx + 1] = imageData[srcIdx + 1]
          chunkData[dstIdx + 2] = imageData[srcIdx + 2]
          chunkData[dstIdx + 3] = imageData[srcIdx + 3]
        }
      }

      chunks.push({ height, imageData: chunkData, width: chunkWidth })
    }

    return chunks
  }

  /**
   * Helper: Encode image chunks as characters
   */
  _encodeTextChunked(chunks: ChunkItem[], charHeight: number, color: string): Buffer {
    const result: number[] = []
    const colorBytes = Buffer.from(color, 'hex')

    if (colorBytes.length !== 3) {
      throw new Error('Color must be 3 bytes (6 hex chars)')
    }

    for (const chunk of chunks) {
      let charBytes = this._charImageToBytes(chunk.imageData, chunk.width, charHeight)

      // Apply bit reversal
      charBytes = this._logicReverseBitsOrderBytes(charBytes)

      // Build character header based on size
      if (charHeight === 32) {
        if (chunk.width <= 16) {
          result.push(0x02) // Char 32x16
          result.push(...colorBytes)
          result.push(...charBytes)
        } else if (chunk.width <= 32) {
          result.push(0x90) // Char 32x32
          result.push(...colorBytes)
          result.push(chunk.width & 0xff)
          result.push(charHeight & 0xff)
          result.push(...charBytes)
        } else {
          throw new Error(`Chunk width ${chunk.width} exceeds maximum for 32px height`)
        }
      } else {
        // charHeight === 16
        if (chunk.width <= 8) {
          result.push(0x00) // Char 16x8
          result.push(...colorBytes)
          result.push(...charBytes)
        } else if (chunk.width <= 16) {
          result.push(0x80) // Char 16x16
          result.push(...colorBytes)
          result.push(chunk.width & 0xff)
          result.push(charHeight & 0xff)
          result.push(...charBytes)
        } else {
          throw new Error(`Chunk width ${chunk.width} exceeds maximum for 16px height`)
        }
      }
    }

    return Buffer.from(result)
  }

  /**
   * Helper: Encode text to bytes
   */
  _encodeText(
    text: string,
    charHeight: number,
    color: string,
    fontFamily: string = 'Arial',
    fontSize: number | null = null
  ): Buffer {
    const result: number[] = []
    const colorBytes = Buffer.from(color, 'hex')

    if (colorBytes.length !== 3) {
      throw new Error('Color must be 3 bytes (6 hex chars)')
    }

    for (const char of text) {
      const { charWidth, imageData } = this._renderCharacter(char, charHeight, fontFamily, fontSize)
      let charBytes = this._charImageToBytes(imageData, charWidth, charHeight)

      // Apply bit reversal
      charBytes = this._logicReverseBitsOrderBytes(charBytes)

      // Build character header based on size
      if (charHeight === 32) {
        if (charWidth <= 16) {
          result.push(0x02) // Char 32x16 - fixed size, no width/height
          result.push(...colorBytes)
          result.push(...charBytes)
        } else if (charWidth <= 32) {
          result.push(0x90) // Char 32x32 - variable, includes width/height
          result.push(...colorBytes)
          result.push(charWidth & 0xff)
          result.push(charHeight & 0xff)
          result.push(...charBytes)
        } else {
          throw new Error(`Character width ${charWidth} exceeds maximum for 32px height`)
        }
      } else {
        // charHeight === 16
        if (charWidth <= 8) {
          result.push(0x00) // Char 16x8 - fixed size, no width/height
          result.push(...colorBytes)
          result.push(...charBytes)
        } else if (charWidth <= 16) {
          result.push(0x80) // Char 16x16 - variable, includes width/height
          result.push(...colorBytes)
          result.push(charWidth & 0xff)
          result.push(charHeight & 0xff)
          result.push(...charBytes)
        } else {
          throw new Error(`Character width ${charWidth} exceeds maximum for 16px height`)
        }
      }
    }

    return Buffer.from(result)
  }
}
