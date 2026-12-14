import { Controller } from "@hotwired/stimulus"

// The weekly hours editor on a café's form: a row per day with an open
// switch and one or more opening times. It writes the schedule as JSON into
// the hidden field, but only once someone changes something (or ticks
// "checked"), so saving other fields doesn't re-confirm old hours.
export default class extends Controller {
  static targets = [ "json", "day", "template" ]

  changed() {
    const schedule = {}
    for (const row of this.dayTargets) {
      const open = row.querySelector("[data-role=open]")
      const intervals = row.querySelector("[data-role=intervals]")
      intervals.hidden = !open.checked
      row.querySelector("[data-role=closed]").hidden = open.checked
      if (!open.checked) continue
      const times = [ ...row.querySelectorAll("[data-role=interval]") ]
        .map((el) => ({ opens: el.querySelector("[data-role=opens]").value, closes: el.querySelector("[data-role=closes]").value }))
        .filter((t) => t.opens && t.closes)
      if (times.length) schedule[row.dataset.day] = times
    }
    this.jsonTarget.value = JSON.stringify(schedule)
  }

  add(event) {
    const row = event.target.closest("[data-hours-editor-target=day]")
    const list = row.querySelector("[data-role=list]")
    list.append(this.templateTarget.content.cloneNode(true))
    this.changed()
  }

  remove(event) {
    const interval = event.target.closest("[data-role=interval]")
    const list = interval.parentElement
    if (list.children.length > 1) interval.remove()
    else interval.querySelectorAll("input").forEach((input) => { input.value = "" })
    this.changed()
  }

  // Copy the first open day's times to every other day.
  copyFirst() {
    const first = this.dayTargets.find((row) => row.querySelector("[data-role=open]").checked)
    if (!first) return
    for (const row of this.dayTargets) {
      if (row === first) continue
      row.querySelector("[data-role=open]").checked = true
      const list = row.querySelector("[data-role=list]")
      list.replaceChildren(...[ ...first.querySelector("[data-role=list]").children ].map((el) => {
        const copy = el.cloneNode(true)
        copy.querySelectorAll("input").forEach((input, i) => { input.value = el.querySelectorAll("input")[i].value })
        return copy
      }))
    }
    this.changed()
  }
}
