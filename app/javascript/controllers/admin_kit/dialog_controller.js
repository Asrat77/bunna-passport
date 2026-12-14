import { Controller } from "@hotwired/stimulus"

// A native <dialog> opened by a button beside it (confirm dialogs, drawers).
// With a "word" field, the submit button waits until that word is typed.
export default class extends Controller {
  static targets = [ "dialog", "word", "submit" ]

  open() {
    this.dialogTarget.showModal()
    this.dialogTarget.querySelector("textarea, input:not([type=hidden]), select")?.focus()
  }

  close() {
    this.dialogTarget.close()
  }

  backdropClose(event) {
    if (event.target === this.dialogTarget) this.close()
  }

  checkWord() {
    if (!this.hasWordTarget || !this.hasSubmitTarget) return
    this.submitTarget.disabled = this.wordTarget.value.trim() !== this.wordTarget.dataset.word
  }
}
