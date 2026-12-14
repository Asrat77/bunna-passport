import { Controller } from "@hotwired/stimulus"

// The console frame: opens the phone menu drawer and asks the search to open.
export default class extends Controller {
  static targets = ["menu"]

  openMenu() {
    this.menuTarget.showModal()
  }

  closeMenu() {
    this.menuTarget.close()
  }

  // A click on the dialog itself (not its panel) is a click on the backdrop.
  backdropClose(event) {
    if (event.target === this.menuTarget) this.closeMenu()
  }

  openSearch() {
    window.dispatchEvent(new CustomEvent("admin-kit:search"))
  }
}
