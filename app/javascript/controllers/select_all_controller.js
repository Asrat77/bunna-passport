import { Controller } from "@hotwired/stimulus"

// Ticks every row of the shop list at once and says how many are ticked.
export default class extends Controller {
  static targets = ["all", "row"]

  toggle() {
    this.rowTargets.forEach((row) => { row.checked = this.allTarget.checked })
    this.count()
  }

  count() {
    const ticked = this.rowTargets.filter((row) => row.checked).length
    this.allTarget.checked = ticked > 0 && ticked === this.rowTargets.length
    this.allTarget.indeterminate = ticked > 0 && ticked < this.rowTargets.length
    const summary = document.getElementById("bulk-edit-count")
    if (summary) summary.textContent = ticked === 1 ? "1 café ticked" : `${ticked} cafés ticked`
  }
}
