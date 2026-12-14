import { Controller } from "@hotwired/stimulus"

// A table row that opens its page when clicked anywhere but a link, button or field.
export default class extends Controller {
  static values = { href: String }

  open(event) {
    if (event.target.closest("a, button, input, select, textarea, label")) return
    if (window.getSelection()?.toString()) return
    window.Turbo ? window.Turbo.visit(this.hrefValue) : (window.location.href = this.hrefValue)
  }
}
