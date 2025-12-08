import * as fs from 'fs'
import * as path from 'path'
import { loadImage } from 'canvas'
import DeviceSession from '../device-session.js'
import { ResizeMethod } from '../enums.js'
import { crc32LE, resizeImage } from '../utils.js'
import BaseCommand from './base.js'
import DeviceInfoCommand from './device-info.js'

export type ImageCommandOptions = {
  imagePath: string
  resizeMethod?: ResizeMethod
}

const SUPPORTED_FORMATS = ['.png', '.jpg', '.jpeg', '.gif', '.bmp', '.webp']

export default class ImageCommand extends BaseCommand {
  private _options: ImageCommandOptions

  constructor(options: ImageCommandOptions, deviceSession: DeviceSession) {
    super(deviceSession)
    this._options = options
  }

  name = 'Image'

  async execute(): Promise<void> {
    const { imagePath, resizeMethod = ResizeMethod.CROP } = this._options

    // Get device info for dimensions
    const deviceInfoCommand = new DeviceInfoCommand(this.session)
    const deviceInfo = await deviceInfoCommand.execute()

    // Load and process image
    const imageBuffer = await this._loadAndProcessImage(
      imagePath,
      deviceInfo.width,
      deviceInfo.height,
      resizeMethod
    )

    // Determine if it's a GIF (simplified - check file extension)
    const isGif = path.extname(imagePath).toLowerCase() === '.gif'

    await this._sendImageData(imageBuffer, isGif)
  }

  validate(): void {
    if (!this._options.imagePath) {
      throw new Error('Image path is required')
    }

    if (!fs.existsSync(this._options.imagePath)) {
      throw new Error(`Image file not found: ${this._options.imagePath}`)
    }

    const ext = path.extname(this._options.imagePath).toLowerCase()
    if (!SUPPORTED_FORMATS.includes(ext)) {
      throw new Error(
        `Unsupported image format: ${ext}. Supported formats: ${SUPPORTED_FORMATS.join(', ')}`
      )
    }
  }

  /**
   * Loads and processes the image (resize/crop as needed)
   * @param {string} imagePath
   * @param {number} targetWidth
   * @param {number} targetHeight
   * @param {ResizeMethod} resizeMethod
   * @returns {Promise<Buffer>}
   */
  private async _loadAndProcessImage(
    imagePath: string,
    targetWidth: number,
    targetHeight: number,
    resizeMethod: ResizeMethod
  ): Promise<Buffer> {
    const ext = path.extname(imagePath).toLowerCase()

    // For GIF, we need special handling (simplified - just read the file)
    if (ext === '.gif') {
      return fs.readFileSync(imagePath)
    }

    const img = await loadImage(imagePath)

    if (img.width === targetWidth && img.height === targetHeight) {
      return fs.readFileSync(imagePath)
    }

    const canvas = resizeImage(img, targetWidth, targetHeight, resizeMethod)

    return canvas.toBuffer('image/png')
  }

  /**
   * Sends image data in chunks over BLE
   * @param {Buffer} fileBytes
   * @param {boolean} isGif
   * @returns {Promise<void>}
   */
  private async _sendImageData(fileBytes: Buffer, isGif: boolean): Promise<void> {
    const sizeBytes = Buffer.alloc(4)
    sizeBytes.writeUInt32LE(fileBytes.length, 0)

    const crcBytes = Buffer.alloc(4)
    crcBytes.writeUInt32LE(crc32LE(fileBytes), 0)

    const windows: Buffer[] = []
    const windowSize = 12 * 1024 // 12KB windows
    let pos = 0
    let windowIndex = 0

    while (pos < fileBytes.length) {
      const windowEnd = Math.min(pos + windowSize, fileBytes.length)
      const chunkPayload = fileBytes.subarray(pos, windowEnd)

      const option = windowIndex === 0 ? 0x00 : 0x02
      const serial = windowIndex === 0 ? 0x01 : 0x65

      const curTail = isGif ? Buffer.from([0x02, serial]) : Buffer.from([0x00, 0x65])

      const header = Buffer.concat([
        Buffer.from([0x02, 0x00, option]),
        sizeBytes,
        crcBytes,
        curTail,
      ])

      const frame = Buffer.concat([header, chunkPayload])

      // Add length prefix (2 bytes little endian for 2 + frame.length)
      const prefix = Buffer.alloc(2)
      prefix.writeUInt16LE(2 + frame.length, 0)

      const message = Buffer.concat([prefix, frame])
      windows.push(message)

      windowIndex++
      pos = windowEnd
    }

    // Send all windows
    for (let i = 0; i < windows.length; i++) {
      const window = windows[i]
      const packets: Buffer[] = []
      const chunkSize = 244 // BLE MTU limitation

      let chunkPos = 0
      while (chunkPos < window.length) {
        const chunkEnd = Math.min(chunkPos + chunkSize, window.length)
        packets.push(window.subarray(chunkPos, chunkEnd))
        chunkPos = chunkEnd
      }

      await this.session.executeCommand(packets, `Image Window ${i + 1}/${windows.length}`, {
        packetDelay: 20,
        waitForAck: true,
      })
    }
  }
}
