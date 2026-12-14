import { Controller } from "@hotwired/stimulus"

// Draws AdminKit::ChartComponent in real pixels for its container, and
// redraws when the container resizes.
//
// pixel: each day a column of small rounded squares on a grid of empty cells,
//   one or two stacked series. Wide cards give each day several grid columns;
//   narrow ones group days so a column never gets too thin.
// bars: thin rounded bars over grey tracks, one per day.
//
// Hover, touch or the arrow keys move a guide with a tooltip card.
const AXIS_W = 40
const X_AXIS_H = 26
const SVG = "http://www.w3.org/2000/svg"

const niceCeil = (x) => {
  if (!(x > 0)) return 1
  const p = Math.pow(10, Math.floor(Math.log10(x)))
  for (const m of [ 1, 2, 2.5, 5, 10 ]) if (m * p >= x - 1e-9) return m * p
  return 10 * p
}
const compact = (n) => {
  const a = Math.abs(n)
  if (a < 1000) return String(Math.round(n * 10) / 10)
  if (a < 999950) return `${Math.round(n / 100) / 10}k`
  return `${Math.round(n / 100000) / 10}M`
}
const firstLabel = (label) => label.split(" – ")[0]
const labelWidth = (label) => firstLabel(label).length * 6.3

export default class extends Controller {
  static targets = [ "plot", "live" ]
  static values = { kind: String, height: Number, title: String, series: Array, points: Array }

  connect() {
    this.active = null
    this.observer = new ResizeObserver(() => this.draw())
    this.observer.observe(this.plotTarget)
    this.draw()
  }

  disconnect() {
    this.observer?.disconnect()
  }

  get colours() {
    return this.seriesValue.map((s) => s.color)
  }

  draw() {
    const width = Math.floor(this.plotTarget.clientWidth)
    if (width === this.width && this.layout) return this.render()
    this.width = width
    this.layout = this.kindValue === "bars" ? this.barsLayout(width) : this.pixelLayout(width)
    this.render()
  }

  // ---- layouts -------------------------------------------------------------

  groups(size) {
    const n = Math.max(1, this.seriesValue.length)
    const points = this.pointsValue
    const sum = (ps) => ({
      label: ps.length === 1 ? ps[0].label : `${ps[0].label} – ${ps[ps.length - 1].label}`,
      values: Array.from({ length: n }, (_, s) => ps.reduce((a, p) => a + (p.values[s] || 0), 0))
    })
    if (size <= 1) return points.map((p) => sum([ p ]))
    const out = []
    const start = points.length % size
    if (start > 0) out.push(sum(points.slice(0, start)))
    for (let i = start; i < points.length; i += size) out.push(sum(points.slice(i, i + size)))
    return out
  }

  pixelLayout(width) {
    const data = this.pointsValue
    if (width <= AXIS_W + 40 || data.length === 0) return null
    const height = this.heightValue
    const plotW = width - AXIS_W
    const narrow = width < 520
    const minCell = narrow ? 6 : 7
    const target = narrow ? 9 : 11
    const maxCols = Math.max(1, Math.floor((plotW + 2) / (minCell + 2)))
    const size = data.length <= maxCols ? 1 : Math.ceil(data.length / maxCols)
    const groups = this.groups(size)
    const per = size === 1 ? Math.max(1, Math.round((plotW + 2) / (target + 2) / groups.length)) : 1
    const cols = per * groups.length
    const rawStep = (plotW + 2) / cols
    const gap = rawStep >= 13 ? 3 : 2
    const cell = Math.min(18, rawStep - gap)
    const step = cell + gap
    const rows = Math.max(6, Math.floor((height + gap) / step))
    const plotH = rows * step - gap
    const peak = Math.max(0, ...groups.map((g) => g.values.reduce((a, b) => a + b, 0)))
    const top = niceCeil(Math.max(peak, 4))
    const stacks = groups.map((g) => {
      const total = g.values.reduce((a, b) => a + b, 0)
      let totalCells = Math.round((total / top) * rows)
      if (total > 0) totalCells = Math.max(1, totalCells)
      let used = 0
      const cells = g.values.map((v, i) => {
        if (i === g.values.length - 1) return Math.max(0, totalCells - used)
        let n = Math.round((v / top) * rows)
        if (v > 0) n = Math.max(1, n)
        n = Math.min(n, totalCells - used)
        used += n
        return n
      })
      return { cells, totalCells }
    })
    const groupW = per * step
    return { kind: "pixel", width, plotH, gap, cell, step, rows, top, per, groups, stacks, groupW, centre: (gi) => AXIS_W + gi * groupW + (groupW - gap) / 2 }
  }

  barsLayout(width) {
    const data = this.pointsValue
    if (width <= AXIS_W + 40 || data.length === 0) return null
    const plotH = this.heightValue
    const groups = this.groups(1)
    const plotW = width - AXIS_W
    const slot = plotW / groups.length
    const barW = Math.max(2, Math.min(8, slot * 0.45))
    const top = niceCeil(Math.max(4, ...groups.map((g) => g.values.reduce((a, b) => a + b, 0))))
    return { kind: "bars", width, plotH, groups, slot, barW, top, groupW: slot, gap: 0, centre: (gi) => AXIS_W + slot * gi + slot / 2 }
  }

  // ---- drawing -------------------------------------------------------------

  el(name, attrs, text) {
    const node = document.createElementNS(SVG, name)
    for (const [ k, v ] of Object.entries(attrs)) node.setAttribute(k, v)
    if (text !== undefined) node.textContent = text
    return node
  }

  render() {
    this.plotTarget.replaceChildren()
    const l = this.layout
    if (!l) return
    const svg = this.el("svg", { width: l.width, height: l.plotH + X_AXIS_H, "aria-hidden": "true" })
    svg.addEventListener("pointermove", (e) => this.point(e))
    svg.addEventListener("pointerdown", (e) => this.point(e))
    svg.addEventListener("pointerleave", () => this.setActive(null))

    // y axis
    const fracs = l.top >= 1000 || l.top % 4 === 0 ? [ 0, 0.25, 0.5, 0.75, 1 ] : l.top % 2 === 0 ? [ 0, 0.5, 1 ] : [ 0, 1 ]
    for (const f of fracs) {
      svg.append(this.el("text", { x: AXIS_W - 10, y: l.plotH - f * l.plotH + (f === 0 ? -1 : f === 1 ? 8 : 3.5), "text-anchor": "end" }, compact(l.top * f)))
    }

    if (l.kind === "pixel") this.drawPixels(svg, l)
    else this.drawBars(svg, l)
    this.drawGuide(svg, l)
    this.drawXAxis(svg, l)
    this.plotTarget.append(svg)
    this.drawTip(l)
  }

  drawPixels(svg, l) {
    const colours = this.colours
    const empty = "rgb(var(--ak-cell))"
    l.groups.forEach((g, gi) => {
      const { cells } = l.stacks[gi]
      for (let j = 0; j < l.per; j++) {
        const x = AXIS_W + (gi * l.per + j) * l.step
        for (let r = 0; r < l.rows; r++) {
          let fill = empty
          let acc = 0
          for (let s = 0; s < cells.length; s++) {
            if (r < acc + cells[s]) { fill = colours[s] || colours[0]; break }
            acc += cells[s]
          }
          const dim = this.active !== null && this.active !== gi && fill !== empty
          svg.append(this.el("rect", {
            x, y: l.plotH - (r + 1) * l.step + l.gap, width: l.cell, height: l.cell,
            rx: Math.max(1.5, l.cell * 0.22), fill, opacity: dim ? 0.7 : 1
          }))
        }
      }
    })
  }

  drawBars(svg, l) {
    const colours = this.colours
    for (const f of [ 0.25, 0.5, 0.75 ]) {
      svg.append(this.el("line", { x1: AXIS_W, x2: l.width, y1: l.plotH * f, y2: l.plotH * f, stroke: "rgb(var(--ak-line))", "stroke-dasharray": "1 5", "stroke-linecap": "round" }))
    }
    l.groups.forEach((g, gi) => {
      const x = l.centre(gi) - l.barW / 2
      const g2 = this.el("g", { opacity: this.active !== null && this.active !== gi ? 0.6 : 1 })
      g2.append(this.el("rect", { x, y: 0, width: l.barW, height: l.plotH, rx: l.barW / 2, fill: "rgb(var(--ak-sf3))" }))
      let base = l.plotH
      g.values.forEach((v, s) => {
        if (v <= 0) return
        const h = Math.max(l.barW, (v / l.top) * (l.plotH - 2))
        base -= h
        g2.append(this.el("rect", { x, y: base, width: l.barW, height: h, rx: l.barW / 2, fill: colours[s] || colours[0] }))
      })
      svg.append(g2)
    })
  }

  drawGuide(svg, l) {
    if (this.active === null) return
    const x = l.centre(this.active)
    svg.append(this.el("line", { x1: x, x2: x, y1: 0, y2: l.plotH, stroke: "rgb(var(--ak-ink2))", "stroke-dasharray": "3 3", "stroke-width": 1 }))
    if (l.kind === "pixel") {
      const cy = Math.max(5, l.plotH - l.stacks[this.active].totalCells * l.step - 6)
      svg.append(this.el("circle", { cx: x, cy, r: 4, fill: "rgb(var(--ak-sf))", stroke: "rgb(var(--ak-ink))", "stroke-width": 1.5 }))
    }
  }

  drawXAxis(svg, l) {
    const left = (gi) => {
      const tw = labelWidth(l.groups[gi].label)
      return Math.min(l.width - tw, Math.max(AXIS_W - 4, l.centre(gi) - tw / 2))
    }
    const shown = new Set()
    let next = Infinity
    for (let gi = l.groups.length - 1; gi >= 0; gi--) {
      const x = left(gi)
      if (x + labelWidth(l.groups[gi].label) + 12 <= next) { shown.add(gi); next = x }
    }
    l.groups.forEach((g, gi) => {
      const on = gi === this.active
      if (!on && !shown.has(gi)) return
      const x = left(gi)
      if (this.active !== null && !on) {
        const ax = left(this.active)
        const aw = labelWidth(l.groups[this.active].label)
        if (x < ax + aw + 8 && x + labelWidth(g.label) + 8 > ax) return
      }
      svg.append(this.el("text", { x, y: l.plotH + 18, class: on ? "ak-chart__on" : "" }, firstLabel(g.label).toUpperCase()))
    })
  }

  drawTip(l) {
    if (this.active === null) { this.liveTarget.textContent = ""; return }
    const g = l.groups[this.active]
    const series = this.seriesValue
    const lines = series.map((s, i) => ({ name: s.name, value: g.values[i] || 0, color: s.color })).reverse()
    if (series.length > 1) lines.push({ name: "Total", value: g.values.reduce((a, b) => a + b, 0), color: "transparent" })

    const W = 176
    const x = l.centre(this.active)
    const flip = x + 14 + W > l.width
    const tip = document.createElement("div")
    tip.className = "ak-chart-tip"
    tip.setAttribute("aria-hidden", "true")
    tip.style.left = `${flip ? Math.max(0, x - 14 - W) : x + 14}px`
    tip.style.top = "8px"
    const title = document.createElement("p")
    title.className = "ak-label"
    title.textContent = g.label
    tip.append(title)
    for (const line of lines) {
      const p = document.createElement("p")
      const dot = document.createElement("span")
      dot.className = "ak-chart__dot"
      dot.style.background = line.color
      const name = document.createElement("span")
      name.textContent = line.name
      const value = document.createElement("span")
      value.className = "ak-num"
      value.textContent = line.value.toLocaleString()
      p.append(dot, name, value)
      tip.append(p)
    }
    this.plotTarget.append(tip)
    this.liveTarget.textContent = `${g.label}: ${lines.map((line) => `${line.name} ${line.value}`).join(", ")}`
  }

  // ---- interaction ---------------------------------------------------------

  point(event) {
    const l = this.layout
    if (!l) return
    const x = event.clientX - event.currentTarget.getBoundingClientRect().left - AXIS_W
    const i = Math.floor(x / l.groupW)
    this.setActive(i >= 0 && i < l.groups.length ? i : null)
  }

  setActive(index) {
    if (index === this.active) return
    this.active = index
    this.render()
  }

  key(event) {
    const l = this.layout
    if (!l) return
    const last = l.groups.length - 1
    const cur = this.active ?? last
    let next = null
    if (event.key === "ArrowRight") next = this.active === null ? last : Math.min(last, cur + 1)
    else if (event.key === "ArrowLeft") next = this.active === null ? last : Math.max(0, cur - 1)
    else if (event.key === "Home") next = 0
    else if (event.key === "End") next = last
    else if (event.key === "Escape") return this.setActive(null)
    if (next === null) return
    event.preventDefault()
    this.setActive(next)
  }

  leave() {
    this.setActive(null)
  }
}
