import { Controller } from "@hotwired/stimulus"

// Ctrl/Cmd+K search. Typing loads `url?q=` into the results frame; arrow keys
// move between hits and Enter opens one.
export default class extends Controller {
  static targets = ["dialog", "input", "frame", "hit"]
  static values = { url: String }

  hotkey(event) {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      event.preventDefault()
      this.dialogTarget.open ? this.dialogTarget.close() : this.open()
    }
  }

  open() {
    if (!this.dialogTarget.open) this.dialogTarget.showModal()
    this.inputTarget.select()
  }

  backdropClose(event) {
    if (event.target === this.dialogTarget) this.dialogTarget.close()
  }

  search() {
    clearTimeout(this.timer)
    this.timer = setTimeout(() => {
      const url = new URL(this.urlValue, window.location.origin)
      url.searchParams.set("q", this.inputTarget.value.trim())
      this.frameTarget.src = url.toString()
    }, 180)
  }

  navigate(event) {
    if (!["ArrowDown", "ArrowUp", "Enter"].includes(event.key)) return
    const hits = this.hitTargets
    if (hits.length === 0) return
    event.preventDefault()
    const at = hits.indexOf(document.activeElement)
    if (event.key === "Enter") return (hits[at] || hits[0]).click()
    const next = event.key === "ArrowDown" ? Math.min(at + 1, hits.length - 1) : Math.max(at - 1, -1)
    next < 0 ? this.inputTarget.focus() : hits[next].focus()
  }

  hitTargetConnected(hit) {
    hit.addEventListener("keydown", (event) => this.navigate(event))
  }
}
