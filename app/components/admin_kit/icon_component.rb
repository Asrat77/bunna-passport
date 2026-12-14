# Line icons: 24-unit paths drawn with a 1.5 stroke in currentColor, the same
# set as the battle-arena and hive888 consoles.
module AdminKit
  class IconComponent < ViewComponent::Base
    PATHS = {
      overview: "M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z",
      activity: "M3 12h4l3-8 4 16 3-8h4",
      people: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c.6-3.4 3.3-5.5 6.5-5.5s5.9 2.1 6.5 5.5M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14.8c1.9.8 3.1 2.6 3.5 5.2",
      cup: "M5 8h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10h1.5a2.5 2.5 0 0 1 0 5H16M8 3.5v2M11 3.5v2M14 3.5v2",
      store: "M4 9.5 5.5 4h13L20 9.5M4 9.5h16M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0M5.5 12v8h13v-8M10 20v-5h4v5",
      edit: "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4",
      flag: "M5 21V4M5 4h11l-2 4 2 4H5",
      check_circle: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 12.5l2.5 2.5L16 9.5",
      key: "M15 14a5 5 0 1 0-4.6-3L3.5 18v2.5H6v-2h2v-2h2l2.3-2.3A5 5 0 0 0 15 14zM16.5 7.5h.01",
      qr: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2M14 18v2M17 17h3v3",
      map: "M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6zM9 4v14M15 6v14",
      chart: "M4 20V10M10 20V4M16 20v-7M21 20H3",
      audit: "M9 4h6v3H9zM9 5.5H6.5A1.5 1.5 0 0 0 5 7v12.5A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V7a1.5 1.5 0 0 0-1.5-1.5H15M8.5 11.5h7M8.5 15h7M8.5 18.5h4",
      layers: "M12 4 3 8.5l9 4.5 9-4.5zM3 12.5l9 4.5 9-4.5M3 16.5 12 21l9-4.5",
      search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4",
      menu: "M4 7h16M4 12h16M4 17h16",
      close: "M6 6l12 12M18 6 6 18",
      chevron_right: "M9.5 6l6 6-6 6",
      chevron_left: "M14.5 6l-6 6 6 6",
      arrow_up: "M12 19V5M6 11l6-6 6 6",
      arrow_down: "M12 5v14M6 13l6 6 6-6",
      info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5.5M12 7.5h.01",
      alert: "M12 4 2.5 20h19zM12 10v4.5M12 17.5h.01",
      check: "M5 12.5l4.5 4.5L19 7.5",
      logout: "M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 16l-4-4 4-4M6 12h10",
      external: "M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5",
      download: "M12 4v11M7.5 10.5 12 15l4.5-4.5M5 20h14",
      plus: "M12 5v14M5 12h14",
      inbox: "M4 13l2.5-8h11l2.5 8M4 13v6h16v-6M4 13h4.5l1 2.5h5l1-2.5H20",
      shield: "M12 3 5 6v5.5c0 4.3 3 7.8 7 9.5 4-1.7 7-5.2 7-9.5V6zM9 12l2 2 4-4",
      clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3.5 2",
      bot: "M6 9h12v10H6zM12 9V5.5M12 5.5h.01M9.5 13.5h.01M14.5 13.5h.01M9.5 16.5h5M3.5 13v3M20.5 13v3",
      chevron_up_down: "M8 9.5l4-4 4 4M8 14.5l4 4 4-4",
      copy: "M9 9h10v11H9zM15 9V5a1 1 0 0 0-1-1H6a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3",
      filter: "M4 5h16l-6 7.5V19l-4 1.5v-8z",
      calendar: "M5 6h14v14H5zM5 10h14M9 3.5v4M15 3.5v4",
      minus: "M5 12h14",
      refresh: "M20 11a8 8 0 0 0-14.5-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.5 4.5L20 16M20 20v-4h-4",
      more: "M6 12h.01M12 12h.01M18 12h.01",
      pin: "M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
      image: "M4 5h16v14H4zM4 15.5l4.5-4.5 4 4 2.5-2.5 5 5M15.5 9.5h.01",
      upload: "M12 15V4M7.5 8.5 12 4l4.5 4.5M5 20h14",
      merge: "M7 4v4a4 4 0 0 0 4 4h2a4 4 0 0 1 4 4v4M17 4v4a4 4 0 0 1-4 4M4 17l3 3 3-3",
      trash: "M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5",
      eye: "M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
      star: "M12 4l2.5 5.2 5.7.8-4.1 4 1 5.7L12 17l-5.1 2.7 1-5.7-4.1-4 5.7-.8z",
      printer: "M7 9V4h10v5M7 17H5a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2M7 14h10v6H7z",
      list: "M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"
    }.freeze

    def initialize(name, size: 18, label: nil, class: nil)
      @path = PATHS.fetch(name.to_sym)
      @size = size
      @label = label
      @class = binding.local_variable_get(:class)
    end

    def call
      tag.svg(
        tag.path(d: @path),
        width: @size, height: @size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor",
        "stroke-width": 1.5, "stroke-linecap": "round", "stroke-linejoin": "round",
        role: (@label ? "img" : nil), "aria-label": @label, "aria-hidden": (@label ? nil : "true"),
        focusable: "false", class: [ "ak-icon", @class ].compact.join(" ")
      )
    end
  end
end
