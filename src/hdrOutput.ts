// Film writes log2(1 + 64 * displayLinear) / log2(257) before the SDR pass.
// This transport covers 0–4 times reference white in each RGB channel. The
// rgba16float canvas is tagged sRGB, so apply its extended transfer function.
const shader = `
@group(0) @binding(0) var encoded: texture_2d<f32>;

@vertex fn vertex(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  let corners = array(vec2f(-1,-1), vec2f(3,-1), vec2f(-1,3));
  return vec4f(corners[i], 0, 1);
}

@fragment fn fragment(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  let code = textureLoad(encoded, vec2i(pos.xy), 0).rgb;
  let light = (pow(vec3f(257.0), code) - 1.0) / 64.0;
  let high = 1.055 * pow(light, vec3f(1.0 / 2.4)) - 0.055;
  return vec4f(select(12.92 * light, high, light > vec3f(0.0031308)), 1);
}`

// GPUTextureUsage.COPY_DST | TEXTURE_BINDING | RENDER_ATTACHMENT.
// The DOM typings here expose the flag type but not the global constants.
const imageUsage = 0x02 | 0x04 | 0x10

export class HdrOutput {
  private readonly range = globalThis.matchMedia?.('(dynamic-range: high)')
  private overlay?: HTMLCanvasElement
  private context?: GPUCanvasContext
  private device?: GPUDevice
  private pipeline?: GPURenderPipeline
  private texture?: GPUTexture
  private binding?: GPUBindGroup
  private menu?: MutationObserver
  private started = false
  private closed = false
  private checked = false
  private checking = false

  constructor(private source: HTMLCanvasElement) {}

  private eligible() {
    return (
      !this.closed &&
      this.range?.matches &&
      !document.hidden &&
      document.body.dataset.page === 'play' &&
      this.source.isConnected
    )
  }

  begin(quality: number) {
    if (quality !== 2 || !this.eligible()) {
      this.hide()
      return false
    }
    if (!this.started) {
      this.started = true
      void this.prepare().catch(() => this.dispose())
    }
    if (!this.pipeline || !this.device) return false
    const { width, height } = this.source
    if (!width || !height || Math.max(width, height) > this.device.limits.maxTextureDimension2D) {
      this.hide()
      return false
    }
    return true
  }

  private async prepare() {
    if (
      !window.isSecureContext ||
      !navigator.gpu ||
      typeof GPUCanvasContext === 'undefined' ||
      typeof GPUCanvasContext.prototype.getConfiguration !== 'function'
    )
      return
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('webgpu') as GPUCanvasContext | null
    if (!context) return
    const adapter = await navigator.gpu.requestAdapter()
    if (!adapter || adapter.info?.isFallbackAdapter || this.closed) return
    const device = await adapter.requestDevice()
    if (this.closed) {
      device.destroy()
      return
    }
    this.device = device
    this.context = context
    void device.lost.then(() => this.dispose())
    device.addEventListener('uncapturederror', () => this.dispose())
    context.configure({
      device,
      format: 'rgba16float',
      colorSpace: 'srgb',
      alphaMode: 'opaque',
      toneMapping: { mode: 'extended' },
    })
    // Older implementations can silently ignore the toneMapping dictionary.
    const applied = context.getConfiguration()
    if (applied?.toneMapping?.mode !== 'extended' || applied.format !== 'rgba16float') {
      this.dispose()
      return
    }
    const module = device.createShaderModule({ code: shader })
    const pipeline = await device.createRenderPipelineAsync({
      layout: 'auto',
      vertex: { module, entryPoint: 'vertex' },
      fragment: { module, entryPoint: 'fragment', targets: [{ format: 'rgba16float' }] },
    })
    if (this.closed) return
    canvas.hidden = true
    canvas.setAttribute('aria-hidden', 'true')
    canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:1'
    this.overlay = canvas
    this.source.after(canvas)
    // Menu transitions stop rendering, so a future frame cannot hide us.
    this.menu = new MutationObserver(this.hide)
    this.menu.observe(document.body, { attributes: true, attributeFilter: ['data-page'] })
    this.range?.addEventListener('change', this.hide)
    document.addEventListener('visibilitychange', this.hide)
    this.source.addEventListener('webglcontextlost', this.hide)
    this.pipeline = pipeline
  }

  // Snapshot the transient HDR encoding synchronously. Film immediately
  // follows with its regular SDR frame, even on a failed copy or submission.
  present() {
    const { device, pipeline, context, overlay, source } = this
    if (!device || !pipeline || !context || !overlay || !this.eligible()) return
    try {
      const { width, height } = source
      if (!this.texture || overlay.width !== width || overlay.height !== height) {
        this.texture?.destroy()
        overlay.width = width
        overlay.height = height
        this.texture = device.createTexture({
          size: [width, height],
          format: 'rgba8unorm',
          usage: imageUsage,
        })
        this.binding = device.createBindGroup({
          layout: pipeline.getBindGroupLayout(0),
          entries: [{ binding: 0, resource: this.texture.createView() }],
        })
      }
      device.queue.copyExternalImageToTexture({ source }, { texture: this.texture, colorSpace: 'srgb' }, [
        width,
        height,
      ])
      const encoder = device.createCommandEncoder()
      const pass = encoder.beginRenderPass({
        colorAttachments: [
          {
            view: context.getCurrentTexture().createView(),
            loadOp: 'clear',
            storeOp: 'store',
            clearValue: [0, 0, 0, 1],
          },
        ],
      })
      pass.setPipeline(pipeline)
      pass.setBindGroup(0, this.binding!)
      pass.draw(3)
      pass.end()
      device.queue.submit([encoder.finish()])
      if (this.checked) {
        if (overlay.hidden) overlay.hidden = false
      } else if (!this.checking) {
        this.checking = true
        // Show only a subsequent fresh frame, never a pending startup frame.
        void device.queue.onSubmittedWorkDone().then(
          () => {
            this.checked = true
          },
          () => this.dispose()
        )
      }
    } catch {
      this.dispose()
    }
  }

  hide = () => {
    if (this.overlay && !this.overlay.hidden) this.overlay.hidden = true
  }

  dispose() {
    if (this.closed) return
    this.closed = true
    this.menu?.disconnect()
    if (this.overlay) {
      this.range?.removeEventListener('change', this.hide)
      document.removeEventListener('visibilitychange', this.hide)
      this.source.removeEventListener('webglcontextlost', this.hide)
    }
    this.overlay?.remove()
    this.texture?.destroy()
    this.context?.unconfigure()
    this.device?.destroy()
  }
}
