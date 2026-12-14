import { Controller } from "@hotwired/stimulus"

// Copies a value to the clipboard and ticks for a moment (AdminKit::CopyComponent).
export default class extends Controller {
  static values = { text: String }

  async copy() {
    try {
      await navigator.clipboard.writeText(this.textValue)
      this.element.classList.add("ak-copy--done")
      setTimeout(() => this.element.classList.remove("ak-copy--done"), 1200)
    } catch {
      // clipboard blocked: nothing to do
    }
  }
}
