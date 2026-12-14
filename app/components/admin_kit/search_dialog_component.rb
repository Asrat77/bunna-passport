# The Ctrl/Cmd+K search: a dialog with one field. As you type it loads
# `url?q=…` into a Turbo frame named "ak-search-results", so the app decides
# what to search and how results look (see AdminKit::SearchResultsComponent).
module AdminKit
  class SearchDialogComponent < BaseComponent
    FRAME = "ak-search-results".freeze

    def initialize(url:, placeholder: "Search…")
      @url = url
      @placeholder = placeholder
    end

    def call
      tag.div(data: { controller: "admin-kit--search", admin_kit__search_url_value: @url,
                      action: "admin-kit:search@window->admin-kit--search#open keydown@window->admin-kit--search#hotkey" }) do
        tag.dialog(class: "ak-dialog ak-search", aria: { label: "Search" },
                   data: { admin_kit__search_target: "dialog", action: "click->admin-kit--search#backdropClose" }) do
          safe_join([
            tag.div(class: "ak-search__field") do
              safe_join([
                icon(:search, size: 18),
                tag.input(type: "search", name: "q", placeholder: @placeholder, autocomplete: "off", spellcheck: "false",
                          aria: { label: "Search" },
                          data: { admin_kit__search_target: "input", action: "input->admin-kit--search#search keydown->admin-kit--search#navigate" }),
                tag.kbd("Esc")
              ])
            end,
            helpers.turbo_frame_tag(FRAME, class: "ak-search__results", data: { admin_kit__search_target: "frame" }) do
              tag.p("Type a name, @handle, email, Telegram id or café.", class: "ak-search__hint")
            end
          ])
        end
      end
    end
  end
end
