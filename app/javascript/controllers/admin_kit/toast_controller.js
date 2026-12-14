import { Controller } from "@hotwired/stimulus"

// A flash toast: goes away on its own after a while, or when dismissed.
export default class extends Controller {
  connect() {
    this.timer = setTimeout(() => this.dismiss(), 6000)
  }

  disconnect() {
    clearTimeout(this.timer)
  }

  dismiss() {
    this.element.remove()
  }
}
