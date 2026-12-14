import { Controller } from "@hotwired/stimulus"

// A native <dialog> opened by a button beside it (the confirm dialog).
export default class extends Controller {
  static targets = ["dialog"]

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
}
