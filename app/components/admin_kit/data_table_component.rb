# The console table. Columns are declared in the block, each with a cell block
# that gets the row:
#
#   <%= render AdminKit::DataTableComponent.new(rows: @users, caption: "People", row_href: ->(u) { console_user_path(u) }) do |table| %>
#     <% table.column("Person", phone: :primary) { |user| user.display_name } %>
#     <% table.column("Cups", align: :right, phone: :secondary, phone_label: "cups") { |user| user.verified_check_ins_count } %>
#   <% end %>
#
# Wide screens get a dense table. On phones each row becomes a card: line one
# holds the :primary columns, line two up to three :secondary ones.
#
# Sorting: give a column `sort: "cups"` and the table `sort: { key:, dir: }`
# plus `sort_url: ->(key, dir) { ... }`; the header becomes a link that
# flips the direction (descending first).
module AdminKit
  class DataTableComponent < BaseComponent
    Column = Data.define(:header, :align, :phone, :phone_label, :css, :sort, :block)

    def initialize(rows:, caption:, row_href: nil, empty_title: "Nothing here yet", empty_body: nil, empty_icon: :inbox, row_class: nil, class: nil,
                   sort: nil, sort_url: nil, row_id: nil)
      @rows = rows.to_a
      @caption = caption
      @row_href = row_href
      @empty_title = empty_title
      @empty_body = empty_body
      @empty_icon = empty_icon
      @row_class = row_class
      @class = binding.local_variable_get(:class)
      @sort = sort
      @sort_url = sort_url
      @row_id = row_id
      @columns = []
    end

    def column(header, align: :left, phone: :hidden, phone_label: nil, class: nil, sort: nil, &block)
      @columns << Column.new(header: header, align: align, phone: phone, phone_label: phone_label,
                             css: binding.local_variable_get(:class), sort: sort, block: block)
      nil
    end

    def before_render
      content # runs the block, which declares the columns
    end

    def call
      return render(EmptyStateComponent.new(title: @empty_title, icon: @empty_icon).with_content(@empty_body.to_s)) if @rows.empty?

      tag.div(class: class_names("ak-table", @class)) { safe_join([ desktop_table, phone_cards ]) }
    end

    private
      # A cell block may write ERB or just return a value (a number, say).
      def cell(column, row)
        value = nil
        helpers.capture { value = column.block.call(row) }.presence || ERB::Util.html_escape(value.to_s)
      end

      def header_cell(column)
        on = @sort && column.sort && @sort[:key].to_s == column.sort.to_s
        sort = (on ? (@sort[:dir].to_s == "asc" ? "ascending" : "descending") : nil)
        label = if column.sort && @sort_url
          dir = on && @sort[:dir].to_s == "desc" ? "asc" : "desc"
          arrow = on ? (@sort[:dir].to_s == "asc" ? :arrow_up : :arrow_down) : :chevron_up_down
          link_to(@sort_url.call(column.sort, dir), class: class_names("ak-table__sort", "ak-table__sort--on": on)) do
            safe_join([ column.header, icon(arrow, size: 12) ])
          end
        else
          column.header
        end
        tag.th(label, scope: "col", aria: { sort: sort }, class: class_names("ak-label", column.css, "ak-right": column.align == :right))
      end

      def href_for(row)
        @row_href&.call(row)
      end

      def desktop_table
        tag.div(class: "ak-table__wide") do
          tag.table do
            safe_join([
              tag.caption(@caption, class: "ak-sr-only"),
              tag.thead(tag.tr(safe_join(
                @columns.map { |column| header_cell(column) } +
                [ (tag.th(tag.span("Open", class: "ak-sr-only"), class: "ak-table__go") if @row_href) ].compact
              ))),
              tag.tbody(safe_join(@rows.map { |row| desktop_row(row) }))
            ])
          end
        end
      end

      def desktop_row(row)
        href = href_for(row)
        cells = @columns.map { |column| tag.td(cell(column, row), class: class_names(column.css, "ak-right": column.align == :right)) }
        cells << tag.td(link_to(icon(:chevron_right, size: 16), href, class: "ak-row-go", aria: { label: "Open" }), class: "ak-table__go") if href
        tag.tr(safe_join(cells), id: @row_id&.call(row), class: class_names(@row_class&.call(row)), data: row_link_data(href))
      end

      def row_link_data(href)
        { controller: "admin-kit--row-link", admin_kit__row_link_href_value: href, action: "click->admin-kit--row-link#open" } if href
      end

      def phone_cards
        first, *others = @columns.select { |column| column.phone == :primary }
        secondary = @columns.select { |column| column.phone == :secondary }.first(3)
        tag.ul(class: "ak-table__cards", aria: { label: @caption }) do
          safe_join(@rows.map do |row|
            inner = safe_join([
              tag.div(class: "ak-table__line1") do
                safe_join([ (tag.span(cell(first, row), class: "ak-table__lead") if first), *others.map { |column| tag.span(cell(column, row)) } ].compact)
              end,
              (tag.div(class: "ak-table__line2") do
                safe_join(secondary.map { |column| tag.span(safe_join([ cell(column, row), (" #{column.phone_label}" if column.phone_label) ].compact)) }, tag.span("·", "aria-hidden": "true"))
              end if secondary.any?)
            ].compact)
            href = href_for(row)
            # Not an <a>: cells often hold links of their own, and links can't nest.
            tag.li(tag.div(inner, class: class_names("ak-table__card", "ak-table__card--link": href), data: row_link_data(href)))
          end)
        end
      end
  end
end
